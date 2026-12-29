import os
from base_test import GoodDeedsTestCase


class TestReportHardening(GoodDeedsTestCase):
    """Content reporting: validation, abuse limits, volunteer coverage, and moderation resolution."""

    def _hdr(self, who):
        return self.get_auth_headers(self.get_token(f"{who}@gooddeeds.space"))

    def _report(self, who, target_type, target_id, reason="Spam or commercial solicitation", notes=""):
        return self.make_request(
            "POST",
            "/api/reports",
            headers=self._hdr(who),
            body={"target_type": target_type, "target_id": target_id, "reason": reason, "notes": notes},
        )

    def _count(self, sql, args=()):
        conn = self.database.get_db()
        try:
            return conn.execute(sql, args).fetchone()[0]
        finally:
            conn.close()

    def test_requires_login(self):
        status, _, _ = self.make_request(
            "POST", "/api/reports", body={"target_type": "POST", "target_id": 1, "reason": "Spam"}
        )
        self.assertEqual(status, 401)

    def test_rejects_unknown_target_types_missing_content_and_type_mismatches(self):
        status, _, _ = self._report("elena", "FEED_ITEM", 1)
        self.assertEqual(status, 400)
        status, _, _ = self._report("elena", "USER", 1)
        self.assertEqual(status, 400)
        status, _, _ = self._report("elena", "POST", 999999)
        self.assertEqual(status, 404)
        status, _, _ = self._report("elena", "POST", 0)
        self.assertEqual(status, 400)
        status, _, _ = self._report("elena", "POST", "abc")
        self.assertEqual(status, 400)
        status, _, _ = self._report("elena", "VOLUNTEER", 1, reason="   ")
        self.assertEqual(status, 400)

        # Verify POST vs KUDOS type mismatch is rejected (404)
        conn = self.database.get_db()
        kudos_row = conn.execute("SELECT id FROM feed_items WHERE item_type = 'KUDOS' LIMIT 1").fetchone()
        conn.close()
        if kudos_row:
            status, _, _ = self._report("arthur", "POST", kudos_row["id"])
            self.assertEqual(status, 404)

        self.assertEqual(self._count("SELECT COUNT(*) FROM content_reports"), 0)

    def test_members_cannot_report_their_own_content(self):
        status, _, body = self._report("maya", "VOLUNTEER", 1)
        self.assertEqual(status, 400)
        self.assertIn("own", body["error"].lower())

    def test_inactive_volunteer_listing_cannot_be_reported(self):
        conn = self.database.get_db()
        conn.execute("UPDATE volunteer_profiles SET is_active = 0 WHERE user_id = 2")
        conn.commit()
        conn.close()
        status, _, _ = self._report("elena", "VOLUNTEER", 2)
        self.assertEqual(status, 404)

    def test_duplicate_pending_report_is_idempotent_and_sends_no_second_email(self):
        status, _, first = self._report("elena", "VOLUNTEER", 1)
        self.assertEqual(status, 201)
        emails_after_first = self._count(
            "SELECT COUNT(*) FROM email_outbox WHERE template_key = 'content_report_alert'"
        )
        self.assertEqual(emails_after_first, 1)

        status, _, again = self._report("elena", "VOLUNTEER", 1)
        self.assertEqual(status, 200)
        self.assertTrue(again.get("already_reported"))
        self.assertEqual(again["report_id"], first["report_id"])
        self.assertEqual(self._count("SELECT COUNT(*) FROM content_reports"), 1)
        self.assertEqual(
            self._count("SELECT COUNT(*) FROM email_outbox WHERE template_key = 'content_report_alert'"), 1
        )

    def test_report_flood_is_rate_limited(self):
        headers = self._hdr("arthur")
        codes = [
            self.make_request(
                "POST",
                "/api/reports",
                headers=headers,
                body={"target_type": "POST", "target_id": 900000 + i, "reason": "Spam"},
            )[0]
            for i in range(12)
        ]
        self.assertEqual(codes[:10], [404] * 10, codes)
        self.assertEqual(codes[10:], [429, 429], codes)

    def test_reason_and_notes_are_cleaned_and_capped(self):
        status, _, body = self._report(
            "elena",
            "VOLUNTEER",
            1,
            reason="Spam\r\nBcc: evil@example.com\x00" + "x" * 500,
            notes="n" * 5000,
        )
        self.assertEqual(status, 201)
        conn = self.database.get_db()
        row = conn.execute(
            "SELECT reason, notes FROM content_reports WHERE id = ?", (body["report_id"],)
        ).fetchone()
        subject = conn.execute(
            "SELECT subject FROM email_outbox WHERE template_key = 'content_report_alert'"
        ).fetchone()[0]
        conn.close()
        self.assertLessEqual(len(row["reason"]), 120)
        self.assertLessEqual(len(row["notes"]), 1000)
        self.assertNotIn("\n", row["reason"])
        self.assertNotIn("\n", subject)

    def test_volunteer_request_can_only_be_reported_by_its_recipient(self):
        status, _, body = self.make_request(
            "POST",
            "/api/volunteers/2/connect",
            headers=self._hdr("elena"),
            body={"message": "Could you help me move this weekend?", "help_category": "Home & Yard Assistance"},
        )
        self.assertEqual(status, 201)
        conn_id = body["connection_id"]

        status, _, _ = self._report("arthur", "VOLUNTEER_REQUEST", conn_id)  # bystander
        self.assertEqual(status, 403)
        status, _, _ = self._report("elena", "VOLUNTEER_REQUEST", conn_id)  # sender
        self.assertEqual(status, 400)
        status, _, _ = self._report(
            "marcus", "VOLUNTEER_REQUEST", conn_id, reason="Harassment or abusive language"
        )
        self.assertEqual(status, 201)

    def test_safety_reports_sort_first_and_are_flagged_urgent(self):
        self._report("elena", "VOLUNTEER", 2, reason="Spam or commercial solicitation")
        self._report("arthur", "VOLUNTEER", 1, reason="Safety concern — someone may be at risk")
        status, _, body = self.make_request("GET", "/api/admin/reports", headers=self._hdr("maya"))
        self.assertEqual(status, 200)
        reports = body["reports"]
        self.assertEqual(len(reports), 2)
        self.assertTrue(reports[0]["is_urgent"])
        self.assertFalse(reports[1]["is_urgent"])
        self.assertTrue(reports[0]["content_snippet"])

    def test_admin_removing_a_volunteer_listing_deactivates_it(self):
        status, _, rep = self._report("elena", "VOLUNTEER", 2)
        self.assertEqual(status, 201)
        status, _, _ = self.make_request(
            "POST",
            f"/api/admin/reports/{rep['report_id']}/resolve",
            headers=self._hdr("maya"),
            body={"action": "DELETE_CONTENT"},
        )
        self.assertEqual(status, 200)
        self.assertEqual(self._count("SELECT is_active FROM volunteer_profiles WHERE user_id = 2"), 0)
        self.assertEqual(self._count("SELECT is_banned FROM users WHERE id = 2") or 0, 0)

    def test_admin_removing_a_volunteer_request_deletes_it(self):
        _, _, body = self.make_request(
            "POST",
            "/api/volunteers/2/connect",
            headers=self._hdr("elena"),
            body={"message": "Please call me at 555-0100 now"},
        )
        conn_id = body["connection_id"]
        _, _, rep = self._report("marcus", "VOLUNTEER_REQUEST", conn_id)
        status, _, _ = self.make_request(
            "POST",
            f"/api/admin/reports/{rep['report_id']}/resolve",
            headers=self._hdr("maya"),
            body={"action": "DELETE_CONTENT"},
        )
        self.assertEqual(status, 200)
        self.assertEqual(self._count("SELECT COUNT(*) FROM volunteer_connections WHERE id = ?", (conn_id,)), 0)

    def test_invalid_resolve_action_is_rejected_and_ban_deactivates_volunteer_listing(self):
        _, _, post_res = self.make_request(
            "POST",
            "/api/posts",
            headers=self._hdr("marcus"),
            body={"title": "Test Post", "theme": "General", "content": "Hello community", "group_ids": [1]},
        )
        post_id = (post_res.get("item") or post_res.get("post", {}))["id"]
        _, _, rep = self._report("elena", "POST", post_id, reason="Spam or commercial solicitation")

        st_bad, _, _ = self.make_request(
            "POST",
            f"/api/admin/reports/{rep['report_id']}/resolve",
            headers=self._hdr("maya"),
            body={"action": "INVALID_ACTION"},
        )
        self.assertEqual(st_bad, 400)

        st_ban, _, _ = self.make_request(
            "POST",
            f"/api/admin/reports/{rep['report_id']}/resolve",
            headers=self._hdr("maya"),
            body={"action": "BAN_AUTHOR"},
        )
        self.assertEqual(st_ban, 200)
        self.assertEqual(self._count("SELECT is_banned FROM users WHERE id = 2"), 1)
        self.assertEqual(self._count("SELECT is_active FROM volunteer_profiles WHERE user_id = 2"), 0)

    def test_a_site_admin_cannot_be_banned_through_report_or_ban_endpoint(self):
        status, _, rep = self._report("elena", "VOLUNTEER", 1)  # user 1 (Maya) is a Site Admin
        self.assertEqual(status, 201)
        status, _, _ = self.make_request(
            "POST",
            f"/api/admin/reports/{rep['report_id']}/resolve",
            headers=self._hdr("maya"),
            body={"action": "BAN_AUTHOR"},
        )
        self.assertEqual(status, 400)
        self.assertEqual(self._count("SELECT is_banned FROM users WHERE id = 1") or 0, 0)
        conn = self.database.get_db()
        status_after = conn.execute(
            "SELECT status FROM content_reports WHERE id = ?", (rep["report_id"],)
        ).fetchone()[0]
        conn.close()
        self.assertEqual(status_after, "PENDING")

        st_direct_ban, _, _ = self.make_request(
            "POST",
            "/api/admin/users/1/ban",
            headers=self._hdr("maya"),
            body={"ban": True},
        )
        self.assertEqual(st_direct_ban, 400)
        self.assertEqual(self._count("SELECT is_banned FROM users WHERE id = 1") or 0, 0)

    def test_non_admins_cannot_read_or_resolve_reports(self):
        _, _, rep = self._report("elena", "VOLUNTEER", 2)
        status, _, _ = self.make_request("GET", "/api/admin/reports", headers=self._hdr("elena"))
        self.assertEqual(status, 403)
        status, _, _ = self.make_request(
            "POST",
            f"/api/admin/reports/{rep['report_id']}/resolve",
            headers=self._hdr("elena"),
            body={"action": "BAN_AUTHOR"},
        )
        self.assertEqual(status, 403)


class TestReportUiAndHeaderPolish(GoodDeedsTestCase):
    """Verifies volunteer reporting UI, emergency guidance, mobile header fit, and dropdown hover bridges."""

    def setUp(self):
        super().setUp()
        base = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base, "static", "app.js"), encoding="utf-8") as f:
            self.js = f.read()
        with open(os.path.join(base, "static", "index.html"), encoding="utf-8") as f:
            self.html = f.read()
        with open(os.path.join(base, "static", "style.css"), encoding="utf-8") as f:
            self.css = f.read()

    def test_volunteer_surfaces_have_report_actions(self):
        self.assertGreaterEqual(self.js.count("openReportModal('VOLUNTEER',"), 2)
        self.assertIn("openReportModal('VOLUNTEER_REQUEST',", self.js)
        self.assertIn("Report this listing", self.js)
        # Profile report link only shown to logged-in non-self viewers
        self.assertIn("currentUser && !isSelf ?", self.js)

    def test_report_modal_offers_safety_reason_and_emergency_guidance(self):
        self.assertIn('value="Safety concern — someone may be at risk"', self.html)
        self.assertIn('id="report-safety-note"', self.html)
        self.assertIn("call 911", self.html)
        self.assertIn("988", self.html)
        self.assertIn('<option value="" disabled selected>', self.html)

    def test_submit_guards_against_double_submit_and_handles_duplicates(self):
        self.assertIn('id="btn-submit-report"', self.html)
        self.assertIn("already_reported", self.js)
        self.assertIn("submitBtn.disabled = true", self.js)

    def test_moderation_queue_marks_urgent_and_labels_new_types(self):
        self.assertIn("Safety concern", self.js)
        self.assertIn("Volunteer listing", self.js)
        self.assertIn("Remove Listing", self.js)

    def test_logged_in_header_fits_mobile_and_dropdowns_have_hover_bridges(self):
        for needle in (
            'class="relative group nav-dropdown-group gd-lg-block" id="kudos-hub-container"',
            'class="relative group nav-dropdown-group gd-lg-block" id="posts-hub-container"',
            'id="nav-invite-friends-btn" type="button" onclick="openInviteWebsiteModal()" class="gd-lg-flex',
        ):
            self.assertIn(needle, self.html)
        self.assertIn("@media (min-width: 1024px)", self.css)
        self.assertIn(".nav-dropdown-panel::before", self.css)
        self.assertIn("function initHeaderDropdownHoverIntent()", self.js)
        mobile_slice = self.html[self.html.index('id="mobile-menu-auth-actions"'):]
        for action in ("openModal('modal-kudos')", "openModal('modal-post')", "openInviteWebsiteModal()"):
            self.assertIn(action, mobile_slice)


class TestCommunityGuidelines(GoodDeedsTestCase):
    """One generic set of guidelines serves every Space and is reachable from each key surface."""

    def setUp(self):
        super().setUp()
        base = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base, "static", "index.html"), encoding="utf-8") as f:
            self.html = f.read()
        with open(os.path.join(base, "static", "app.js"), encoding="utf-8") as f:
            self.js = f.read()

    def _guidelines(self):
        start = self.html.index('id="modal-guidelines"')
        return self.html[start:self.html.index("</dialog>", start)]

    def test_guidelines_are_generic_and_not_tied_to_a_specific_space(self):
        text = self._guidelines()
        for space_name in ("Lifewire", "NAMI", "Medical Help", "Mental Health & Peer Listening", "Urban Gardens"):
            self.assertNotIn(space_name, text)
        self.assertIn("every Space", text)
        self.assertIn("can't relax these guidelines", text)

    def test_guidelines_cover_core_rules_and_stay_consistent_with_terms(self):
        text = self._guidelines()
        for needle in (
            "Be kind and respectful",
            "Keep it genuine",
            "Protect privacy",
            "not professional advice",
            "Safety comes first",
            "<strong>911</strong>",
            "<strong>988</strong>",
            "Safety concern",
            "under 18",
            "Report",
        ):
            self.assertIn(needle, text)
        for risky in ("within 24", "guarantee", "background check", "vetted"):
            self.assertNotIn(risky, text.lower())

    def test_guidelines_reachable_from_every_key_surface(self):
        self.assertGreaterEqual(self.html.count("openModal('modal-guidelines')"), 4)
        self.assertIn('id="group-guidelines-note"', self.html)
        self.assertIn('if (path === "/guidelines")', self.js)
        self.assertIn('rawPathname === "/guidelines"', self.js)

    def test_moderation_email_links_to_shareable_guidelines_url(self):
        from email_templates import build_moderation_action_email
        mail = build_moderation_action_email("Sam", "CONTENT_REMOVED", "post", base_url="https://www.gooddeeds.space")
        self.assertIn("https://www.gooddeeds.space/#/guidelines", mail["html_body"])
        self.assertIn("Community Guidelines", mail["html_body"])
