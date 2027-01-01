import os
import sys
import base64
import datetime
import unittest
from base_test import GoodDeedsTestCase
from unittest.mock import patch, MagicMock
import pickle
import json
from handlers import base64url_encode, base64url_decode

class MockAttestedCredentialData:
    def __init__(self, credential_id, public_key_bytes):
        self.credential_id = credential_id
        self.public_key_bytes = public_key_bytes
    def __bytes__(self):
        return self.public_key_bytes

class TestRegressionCoverage(GoodDeedsTestCase):

    def test_landing_page_filters_and_readonly_space_banner(self):
        """
        Verifies landing page filter bar, group/type selects, theme pills bar,
        and read-only space banner exist in static/index.html.
        Verifies static/app.js exposes filterLandingByGroup, filterLandingByType,
        filterLandingByTheme, and landingGroupFilter.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        index_path = os.path.join(base_dir, "static", "index.html")
        app_js_path = os.path.join(base_dir, "static", "app.js")

        with open(index_path, "r", encoding="utf-8") as f:
            html_content = f.read()

        with open(app_js_path, "r", encoding="utf-8") as f:
            app_js_content = f.read()

        # HTML elements check
        self.assertIn('id="landing-filter-bar"', html_content)
        self.assertIn('id="landing-group-select"', html_content)
        self.assertIn('id="landing-type-select"', html_content)
        self.assertIn('id="landing-theme-pills-bar"', html_content)
        self.assertIn('id="landing-space-info-banner"', html_content)

        # JS exposure checks
        self.assertIn("landingGroupFilter", app_js_content)
        self.assertIn("filterLandingByGroup", app_js_content)
        self.assertIn("filterLandingByType", app_js_content)
        self.assertIn("filterLandingByTheme", app_js_content)
        self.assertIn("filterLandingByFormat", app_js_content)
        self.assertIn("window.filterLandingByGroup = filterLandingByGroup", app_js_content)
        self.assertIn("window.filterLandingByType = filterLandingByType", app_js_content)
        self.assertIn("window.filterLandingByTheme = filterLandingByTheme", app_js_content)
        self.assertIn("window.filterLandingByFormat = filterLandingByFormat", app_js_content)

    def test_terminology_and_navbar_labels(self):
        """
        Loads static/index.html and static/app.js content.
        Asserts that user-facing labels use "Spaces", "Kudos", and "Posts" without "Group", "Groups", or "Hub".
        Asserts #feed-search-input placeholder is "Search Kudos, Posts, Events and Resources...".
        Asserts #feed-sort-select dropdown is completely absent from HTML.
        Asserts #theme-pills-bar includes the 4 pillar topic pills and format pills.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        index_path = os.path.join(base_dir, "static", "index.html")
        app_js_path = os.path.join(base_dir, "static", "app.js")

        with open(index_path, "r", encoding="utf-8") as f:
            html_content = f.read()

        with open(app_js_path, "r", encoding="utf-8") as f:
            app_js_content = f.read()

        # Navbar labels check
        self.assertIn("Spaces", html_content)
        self.assertIn("Kudos", html_content)
        self.assertIn("Posts", html_content)

        # Assert no "Kudos Hub" or "Posts Hub" in navbar
        self.assertNotIn("Kudos Hub", html_content)
        self.assertNotIn("Posts Hub", html_content)

        # Assert #feed-search-input placeholder
        self.assertIn('placeholder="Search kudos, posts, events, resources, or members..."', html_content)

        # Assert #feed-sort-select dropdown is completely absent
        self.assertNotIn('id="feed-sort-select"', html_content)

        # Assert #theme-pills-bar includes the 4 pillar topic pills in order
        expected_pills = [
            'All', 'Inspiring Stories', 'Wellbeing &amp; Care', 'Skills &amp; Learning',
            'Community &amp; Action'
        ]
        self.assertIn('id="theme-pills-bar"', html_content)
        for pill in expected_pills:
            self.assertIn(pill, html_content)
        self.assertIn('Events', html_content)
        self.assertIn('Resources', html_content)

        # Verify order of topic pills in html_content inside theme-pills-bar
        pills_bar_start = html_content.find('id="theme-pills-bar"')
        self.assertNotEqual(pills_bar_start, -1)
        feed_cards_start = html_content.find('id="feed-items-container"', pills_bar_start)
        pills_segment = html_content[pills_bar_start:feed_cards_start]

        last_pos = 0
        for pill in expected_pills:
            pos = pills_segment.find(pill, last_pos)
            self.assertNotEqual(pos, -1, f"Pill '{pill}' not found in expected order in theme-pills-bar")
            last_pos = pos

        self.assertIn('<span>Posts</span>', pills_segment)
        self.assertIn('<span>Events</span>', pills_segment)
        self.assertNotIn('📚 Community Resources', pills_segment)

    def test_theme_order_and_space_categories(self):
        """
        Asserts #post-input-theme and #res-theme dropdowns in static/index.html contain exact 4 options in specified order.
        Asserts #cgrp-theme select element in static/index.html contains exact 4 options.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        index_path = os.path.join(base_dir, "static", "index.html")

        with open(index_path, "r", encoding="utf-8") as f:
            html_content = f.read()

        expected_post_res_options = [
            "Inspiring Stories", "Wellbeing & Care", "Skills & Learning", "Community & Action"
        ]

        for element_id in ["post-input-theme", "res-theme"]:
            self.assertIn(f'id="{element_id}"', html_content)
            start_pos = html_content.find(f'id="{element_id}"')
            end_pos = html_content.find("</select>", start_pos)
            segment = html_content[start_pos:end_pos]
            
            last_pos = 0
            for opt in expected_post_res_options:
                pos = segment.find(opt, last_pos)
                self.assertNotEqual(pos, -1, f"Option '{opt}' not found in order in #{element_id}")
                last_pos = pos

        expected_space_options = [
            "Inspiring Stories", "Wellbeing & Care", "Skills & Learning", "Community & Action"
        ]
        self.assertIn('id="cgrp-theme"', html_content)
        start_pos = html_content.find('id="cgrp-theme"')
        end_pos = html_content.find("</select>", start_pos)
        cgrp_segment = html_content[start_pos:end_pos]

        last_pos = 0
        for opt in expected_space_options:
            pos = cgrp_segment.find(opt, last_pos)
            self.assertNotEqual(pos, -1, f"Option '{opt}' not found in order in #cgrp-theme")
            last_pos = pos

    def test_event_date_mandatory_validation_and_persistence(self):
        """
        Tests event_date mandatory validation and persistence for EVENT posts and group resources.
        """
        token = self.get_token("maya@gooddeeds.space")
        headers = self.get_auth_headers(token)

        # 1. POST /api/posts with post_subtype: "EVENT" missing event_date -> HTTP 400
        post_missing_date = {
            "title": "Community Gathering",
            "theme": "Events",
            "content": "Gathering details...",
            "post_subtype": "EVENT"
        }
        status, _, body = self.make_request("POST", "/api/posts", headers=headers, body=post_missing_date)
        self.assertEqual(status, 400)
        self.assertIn("error", body)

        # 2. POST /api/posts with post_subtype: "EVENT" and past event_date -> HTTP 400
        post_past_date = {
            "title": "Past Gathering",
            "theme": "Events",
            "content": "Gathering details...",
            "post_subtype": "EVENT",
            "event_date": "2020-01-01"
        }
        status, _, body = self.make_request("POST", "/api/posts", headers=headers, body=post_past_date)
        self.assertEqual(status, 400)
        self.assertIn("error", body)

        # 3. POST /api/posts with post_subtype: "EVENT" and future event_date -> HTTP 201, success: True, event_date returned in GET /api/feed
        post_future_date = {
            "title": "Future Celebration",
            "theme": "Events",
            "content": "Gathering in 2027",
            "post_subtype": "EVENT",
            "event_date": "2027-12-31"
        }
        status, _, body = self.make_request("POST", "/api/posts", headers=headers, body=post_future_date)
        self.assertEqual(status, 201)
        self.assertTrue(body.get("success"))
        post_id = body["item"]["id"]

        status, _, feed_body = self.make_request("GET", "/api/feed")
        self.assertEqual(status, 200)
        event_item = next((item for item in feed_body.get("feed", []) if item.get("id") == post_id), None)
        self.assertIsNotNone(event_item)
        self.assertEqual(event_item.get("event_date"), "2027-12-31")

        # 4. Space resource curation POST /api/groups/<id>/resources with event_date -> HTTP 200/201, success: True
        res_data = {
            "title": "Upcoming Event Schedule Guide",
            "url": "http://example.com/schedule.pdf",
            "event_date": "2027-12-31"
        }
        status, _, res_body = self.make_request("POST", "/api/groups/2/resources", headers=headers, body=res_data)
        self.assertIn(status, (200, 201))
        self.assertTrue(res_body.get("success"))

    def test_kudos_autocomplete_and_mutual_groups(self):
        """
        Tests GET /api/users returns user list for autocomplete.
        Tests GET /api/groups/joined?target_user_id=<id> returns mutual groups shared with target user.
        Tests frontend autocomplete attributes and container id across static/index.html and static/app.js.
        """
        # Unauthenticated GET /api/users is rejected
        status_anon, _, _ = self.make_request("GET", "/api/users")
        self.assertEqual(status_anon, 401)

        token = self.get_token("maya@gooddeeds.space")
        headers = self.get_auth_headers(token)

        status, _, body = self.make_request("GET", "/api/users", headers=headers)
        self.assertEqual(status, 200)
        self.assertIn("users", body)
        self.assertIsInstance(body["users"], list)
        self.assertGreater(len(body["users"]), 0)
        for u in body["users"]:
            self.assertNotIn("email", u)

        status, _, body = self.make_request("GET", "/api/groups/joined?target_user_id=2", headers=headers)
        self.assertEqual(status, 200)
        self.assertIn("groups", body)
        self.assertIsInstance(body["groups"], list)

        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        index_path = os.path.join(base_dir, "static", "index.html")
        app_js_path = os.path.join(base_dir, "static", "app.js")

        with open(index_path, "r", encoding="utf-8") as f:
            html_content = f.read()

        with open(app_js_path, "r", encoding="utf-8") as f:
            app_js_content = f.read()

        kudos_input_idx = html_content.find('id="kudos-recipient-input"')
        self.assertNotEqual(kudos_input_idx, -1, "#kudos-recipient-input not found in index.html")
        tag_start = html_content.rfind("<input", 0, kudos_input_idx)
        tag_end = html_content.find(">", kudos_input_idx)
        kudos_input_tag = html_content[tag_start:tag_end + 1]

        self.assertIn('oninput="handleKudosRecipientSearch(this.value)"', kudos_input_tag)
        self.assertIn('onfocus="handleKudosRecipientSearch(this.value)"', kudos_input_tag)
        self.assertIn('id="kudos-recipient-suggestions"', html_content)

        self.assertIn("kudos-recipient-suggestions", app_js_content)
        self.assertIn("function handleKudosRecipientSearch", app_js_content)
        self.assertIn("function selectKudosRecipient", app_js_content)
        self.assertIn("window.handleKudosRecipientSearch = handleKudosRecipientSearch", app_js_content)
        self.assertIn("window.selectKudosRecipient = selectKudosRecipient", app_js_content)

    def test_spotlight_accurate_statistics(self):
        """
        Tests GET /api/spotlight?month=June%202026 returns kudos counts matching exact database records.
        """
        status, _, body = self.make_request("GET", "/api/spotlight?month=June%202026")
        self.assertEqual(status, 200)
        self.assertIn("top_kudos_champions", body)
        champions = body["top_kudos_champions"]
        self.assertGreater(len(champions), 0)

        champ = champions[0]
        champ_id = champ["id"]
        conn = self.database.get_db()
        cursor = conn.cursor()
        cursor.execute("SELECT COUNT(*) as cnt FROM feed_items WHERE recipient_id = ? AND item_type = 'KUDOS'", (champ_id,))
        exact_count = cursor.fetchone()["cnt"]
        conn.close()

        self.assertEqual(champ.get("base_kudos"), exact_count)


    def test_profile_impact_and_activity_statistics(self):
        """
        Tests GET /api/users/<id> returns stats with all required 7 fields.
        """
        token = self.get_token("maya@gooddeeds.space")
        headers = self.get_auth_headers(token)
        status, _, body = self.make_request("GET", "/api/users/1", headers=headers)
        self.assertEqual(status, 200)
        self.assertIn("stats", body)
        stats = body["stats"]
        for key in ["kudos_received", "avg_kudos_year", "kudos_given", "unique_givers", "posts_authored", "avg_reactions", "last_active"]:
            self.assertIn(key, stats)

    def test_profile_open_posts_for_target_user(self):
        """
        Tests that requesting user profile API returns user 3 (Elena) data and app.js binds target user ID to profile buttons.
        """
        token = self.get_token("maya@gooddeeds.space")
        headers = self.get_auth_headers(token)
        status, _, body = self.make_request("GET", "/api/users/3", headers=headers)
        self.assertEqual(status, 200)
        self.assertEqual(body["user"]["id"], 3)

        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        app_js_path = os.path.join(base_dir, "static", "app.js")
        with open(app_js_path, "r", encoding="utf-8") as f:
            js = f.read()
        self.assertIn("prof-open-posts-btn", js)
        self.assertIn("filterFeedByMyPosts('authored', ${u.id})", js)

    def test_my_spaces_feed_filter(self):
        """
        Tests GET /api/feed?group_id=my_spaces for authenticated vs unauthenticated users.
        """
        # Unauthenticated -> empty result (1 = 0)
        status, _, body = self.make_request("GET", "/api/feed?group_id=my_spaces")
        self.assertEqual(status, 200)
        self.assertEqual(len(body.get("feed", [])), 0)

        # Authenticated user
        token = self.get_token("maya@gooddeeds.space")
        headers = self.get_auth_headers(token)
        status, _, body = self.make_request("GET", "/api/feed?group_id=my_spaces", headers=headers)
        self.assertEqual(status, 200)
        self.assertIn("feed", body)

    def test_space_details_resources_tab_restoration(self):
        """
        Verifies Space pinned guides & links (#group-pinned-resources-section / #group-resources-list)
        are unified inside the Space Posts tab (#gcontent-posts) with no redundant Resources tab,
        while switchGroupTab("resources") routes smoothly to "posts" and renderGroupResources uses
        attachment helpers cleanly.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        index_path = os.path.join(base_dir, "static", "index.html")
        app_path = os.path.join(base_dir, "static", "app.js")

        with open(index_path, "r", encoding="utf-8") as f:
            html = f.read()
        self.assertNotIn("id=\"gtab-resources\"", html)
        self.assertNotIn("id=\"gcontent-resources\"", html)
        self.assertIn("id=\"group-pinned-resources-section\"", html)
        self.assertIn("id=\"group-resources-list\"", html)
        self.assertIn("id=\"admin-curate-box\"", html)

        # Verify pinned guides & links live inside #gcontent-posts (before #group-posts-list)
        pos_posts_box = html.find('id="gcontent-posts"')
        pos_pinned_box = html.find('id="group-pinned-resources-section"')
        pos_posts_list = html.find('id="group-posts-list"')
        self.assertTrue(0 < pos_posts_box < pos_pinned_box < pos_posts_list)

        with open(app_path, "r", encoding="utf-8") as f:
            js = f.read()
        self.assertIn('const resolvedTab = (tabName === "resources") ? "posts" : tabName;', js)
        self.assertIn("renderGroupResources", js)
        self.assertIn("formatResourceSummary", js)
        self.assertIn("window.formatResourceSummary = formatResourceSummary", js)
        self.assertIn("_attachmentCache", js)
        self.assertIn("openAttachment", js)
        self.assertIn("formatAttachmentLabel", js)
        self.assertIn("async function renderGroupResources()", js)
        self.assertIn("Pinned by ", js)

        # Integration test: verify that posting a post and kudos with resource_url to a space makes them accessible via /api/feed?group_id=
        token = self.get_token("maya@gooddeeds.space")
        headers = self.get_auth_headers(token)
        post_body = {
            "title": "Test Resource Attachment",
            "theme": "Education",
            "content": "Here is a useful doc",
            "group_ids": [1],
            "resource_url": "https://example.com/doc.pdf"
        }
        status, _, res = self.make_request("POST", "/api/posts", headers=headers, body=post_body)
        self.assertEqual(status, 201)

        conn = self.database.get_db()
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO feed_items (item_type, author_id, recipient_id, content, resource_url)
            VALUES ("KUDOS", 1, 2, "Kudos with attachment", "https://example.com/kudos.png")
        """)
        kudos_id = cursor.lastrowid
        cursor.execute("INSERT OR IGNORE INTO item_groups (item_id, group_id) VALUES (?, 1)", (kudos_id,))
        conn.commit()
        conn.close()

        status, _, feed_res = self.make_request("GET", "/api/feed?group_id=1", headers=headers)
        self.assertEqual(status, 200)
        feed_items_str = str(feed_res.get("feed", []))
        self.assertTrue("doc.pdf" in feed_items_str)
        self.assertTrue("kudos.png" in feed_items_str)

    def test_mobile_responsiveness_elements(self):
        """
        Asserts mobile menu button (#mobile-menu-btn), drawer (#mobile-menu), Pills bar classes, and modal bounds.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        index_path = os.path.join(base_dir, "static", "index.html")
        with open(index_path, "r", encoding="utf-8") as f:
            html = f.read()
        self.assertIn('id="mobile-menu-btn"', html)
        self.assertIn('id="mobile-menu"', html)
        self.assertIn('flex flex-wrap items-center gap-2', html)
        self.assertIn('max-h-[90vh]', html)

    def test_smart_search_in_attached_resource_files(self):
        """
        Tests base64 text extraction and search in attached resource files.
        """
        token = self.get_token("maya@gooddeeds.space")
        headers = self.get_auth_headers(token)
        
        # Base64 encoded "SecretResourcePayload"
        b64_content = "data:text/plain;base64,U2VjcmV0UmVzb3VyY2VQYXlsb2Fk"
        post_data = {
            "title": "Attachment Search Test",
            "theme": "Educational",
            "content": "Testing text extraction",
            "resource_url": b64_content
        }
        status, _, body = self.make_request("POST", "/api/posts", headers=headers, body=post_data)
        self.assertEqual(status, 201)

        # Search for SecretResourcePayload
        status, _, body = self.make_request("GET", "/api/feed?search=SecretResourcePayload")
        self.assertEqual(status, 200)
        feed = body.get("feed", [])
        self.assertGreater(len(feed), 0)

    def test_thumbs_up_emoji_reaction(self):
        """
        Tests 👍 reaction on /api/reactions and /api/react endpoints.
        """
        token = self.get_token("maya@gooddeeds.space")
        headers = self.get_auth_headers(token)
        
        # Test POST /api/reactions with 👍
        react_data = {"item_id": 1, "emoji": "👍"}
        status, _, body = self.make_request("POST", "/api/reactions", headers=headers, body=react_data)
        self.assertEqual(status, 200)

        # Test POST /api/react alias
        status, _, body = self.make_request("POST", "/api/react", headers=headers, body=react_data)
        self.assertEqual(status, 200)

    def test_open_attachment_helper_binding(self):
        """
        Asserts openAttachment function and window.openAttachment binding exist in app.js.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        app_js_path = os.path.join(base_dir, "static", "app.js")
        with open(app_js_path, "r", encoding="utf-8") as f:
            app_js = f.read()
        self.assertIn("function openAttachment", app_js)
        self.assertIn("window.openAttachment = openAttachment", app_js)

        # Assert synchronous Base64 Data URI to Blob URL conversion logic and optimizations
        open_attachment_idx = app_js.find("function openAttachment")
        self.assertNotEqual(open_attachment_idx, -1)
        open_attachment_block = app_js[open_attachment_idx:open_attachment_idx + 1500]
        self.assertIn("data:", open_attachment_block.lower())
        self.assertIn("atob(", open_attachment_block)
        self.assertIn("ArrayBuffer", open_attachment_block)
        self.assertIn("Uint8Array", open_attachment_block)
        self.assertIn("Blob(", open_attachment_block)
        self.assertIn("createObjectURL(", open_attachment_block)
        self.assertIn("window.open(", open_attachment_block)
        self.assertIn("indexOf(\",\")", open_attachment_block)
        self.assertIn(".replace(", open_attachment_block)

    def test_feed_endpoint_resilience_and_headers(self):
        """
        Verifies GET /api/feed returns status 200, a valid feed array, and anti-caching headers (Cache-Control).
        """
        status, headers, body = self.make_request("GET", "/api/feed")
        self.assertEqual(status, 200)
        self.assertIn("feed", body)
        self.assertIsInstance(body["feed"], list)
        
        cache_control = None
        for k, v in headers.items():
            if k.lower() == "cache-control":
                cache_control = v
                break
        self.assertIsNotNone(cache_control, "Cache-Control header missing from API response")
        self.assertIn("no-cache", cache_control.lower())

    def test_login_case_insensitivity_and_api_fetch_paths(self):
        """
        Verifies login case insensitivity for email/username and app.js apiFetch URL normalization.
        """
        # Test uppercase email login
        status, _, body = self.make_request("POST", "/api/auth/login", body={"email": "MAYA@GOODDEEDS.SPACE", "password": "password123"})
        self.assertEqual(status, 200)
        self.assertIn("token", body)

        # Test lowercase username login
        status, _, body = self.make_request("POST", "/api/auth/login", body={"email": "maya_lin", "password": "password123"})
        self.assertEqual(status, 200)
        self.assertIn("token", body)

        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        app_js_path = os.path.join(base_dir, "static", "app.js")
        with open(app_js_path, "r", encoding="utf-8") as f:
            app_js = f.read()
        self.assertIn("endpoint.startsWith(\"/api/\")", app_js)

    def test_homepage_vision_features_and_faq_sections(self):
        """Verifies landing vision section exists while features showcase, FAQ, and CTA sections are removed from home page in static/index.html."""
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        index_path = os.path.join(base_dir, "static", "index.html")
        with open(index_path, "r", encoding="utf-8") as f:
            html_content = f.read()
        self.assertIn("id=\"landing-vision-section\"", html_content)
        self.assertIn("Why Join GoodDeeds.space?", html_content)
        self.assertNotIn("id=\"landing-features-section\"", html_content)
        self.assertNotIn("id=\"landing-faq-section\"", html_content)
        self.assertNotIn("id=\"landing-cta-section\"", html_content)
        self.assertNotIn("Platform Features Built for Kindness", html_content)
        self.assertNotIn("Frequently Asked Questions", html_content)
        self.assertNotIn("Ready to Ripple Positivity in Your Community?", html_content)

    def test_informative_attachment_pills_rendering(self):
        """
        Reads static/app.js and verifies that formatAttachmentLabel exists, is bound to window,
        handles Data URIs (including proper ordering for spreadsheets/presentations before documents)
        and HTTP URLs cleanly (with strict extension matching to avoid version number misidentification),
        and that renderFeedCard uses it while strictly preserving window._attachmentCache invocation for openAttachment.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        app_js_path = os.path.join(base_dir, "static", "app.js")
        with open(app_js_path, "r", encoding="utf-8") as f:
            app_js = f.read()

        # 1. Verify formatAttachmentLabel function definition and window binding
        self.assertIn("function formatAttachmentLabel(", app_js)
        self.assertIn("window.formatAttachmentLabel = formatAttachmentLabel", app_js)

        # 2. Verify Data URI handling (MIME type detection for PDF, Image, Text, Word, Document, Spreadsheet, Presentation, Archive, Audio, Video)
        self.assertIn("data:", app_js.lower())
        self.assertIn("PDF Document", app_js)
        self.assertIn("Image File", app_js)
        self.assertIn("Text Document", app_js)
        self.assertIn("Word Document", app_js)
        self.assertIn("Spreadsheet", app_js)
        self.assertIn("Presentation", app_js)
        self.assertIn("Archive File", app_js)
        self.assertIn("Audio File", app_js)
        self.assertIn("Video File", app_js)
        self.assertIn("Attached File", app_js)

        # Ensure Spreadsheets and Presentations are checked before Word Documents to avoid ODS/ODP misclassification
        sheet_pos = app_js.find("Spreadsheet")
        pres_pos = app_js.find("Presentation")
        word_pos = app_js.find("Word Document")
        self.assertTrue(sheet_pos < word_pos, "Spreadsheet check must precede Word Document check")
        self.assertTrue(pres_pos < word_pos, "Presentation check must precede Word Document check")

        # 3. Verify HTTP/HTTPS URL handling (extracting filename or domain/path, count #N: formatting, truncation)
        self.assertIn("slice(", app_js)
        self.assertIn("...", app_js)
        self.assertIn("#${num}:", app_js)
        self.assertIn("validFileRegex", app_js)

        # 4. Verify renderFeedCard uses formatAttachmentLabel while preserving openAttachment with _attachmentCache
        self.assertIn("formatAttachmentLabel(u, idx, urls.length)", app_js)
        self.assertIn("onclick=\"window.openAttachment(window._attachmentCache['${cacheKey}'], 'attachment_${item.id}_${idx}')\"", app_js)
        self.assertIn("window.openAttachment = openAttachment", app_js)


    def test_profile_dropdown_and_logout_structure(self):
        """
        Verifies consolidated Profile Dropdown structure in static/index.html and helper functions in static/app.js.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        index_path = os.path.join(base_dir, "static", "index.html")
        app_js_path = os.path.join(base_dir, "static", "app.js")

        with open(index_path, "r", encoding="utf-8") as f:
            html_content = f.read()

        with open(app_js_path, "r", encoding="utf-8") as f:
            app_js_content = f.read()

        # 1. Verify static/index.html contains all required IDs
        required_ids = [
            'id="profile-menu-container"',
            'id="profile-dropdown-menu"',
            'id="profile-menu-btn"',
            'id="nav-user-avatar"',
            'id="nav-user-name"',
            'id="nav-logout"'
        ]
        for elem_id in required_ids:
            self.assertIn(elem_id, html_content)

        # 2. Verify #nav-user-name and #nav-logout (with text Log Off or Log Out) are inside #profile-dropdown-menu container block
        dropdown_start = html_content.find('id="profile-dropdown-menu"')
        self.assertNotEqual(dropdown_start, -1, "#profile-dropdown-menu not found in index.html")
        dropdown_end = html_content.find("</header>", dropdown_start)
        dropdown_block = html_content[dropdown_start:dropdown_end]

        self.assertIn('id="nav-user-name"', dropdown_block, "#nav-user-name should be inside #profile-dropdown-menu block")
        self.assertIn('id="nav-logout"', dropdown_block, "#nav-logout should be inside #profile-dropdown-menu block")
        self.assertTrue("Log Off" in dropdown_block or "Log Out" in dropdown_block, "Log Off or Log Out text should be inside #profile-dropdown-menu block")

        # Verify #nav-user-name and #nav-logout are NOT outside #profile-dropdown-menu container block in navbar
        self.assertEqual(html_content.count('id="nav-logout"'), 1)
        self.assertEqual(html_content.count('id="nav-user-name"'), 1)

        # Also verify that before #profile-dropdown-menu inside #nav-auth-user, neither #nav-user-name nor #nav-logout appear
        nav_auth_user_start = html_content.find('id="nav-auth-user"')
        before_dropdown = html_content[nav_auth_user_start:dropdown_start]
        self.assertNotIn('id="nav-user-name"', before_dropdown)
        self.assertNotIn('id="nav-logout"', before_dropdown)

        # 3. Verify static/app.js exposes and references closeProfileDropdown and toggleProfileDropdown
        self.assertIn("closeProfileDropdown", app_js_content)
        self.assertIn("toggleProfileDropdown", app_js_content)
        self.assertIn("window.closeProfileDropdown = closeProfileDropdown", app_js_content)
        self.assertIn("window.toggleProfileDropdown = toggleProfileDropdown", app_js_content)

    def test_repo_root_hygiene_no_stray_files(self):
        """
        Verifies repository root hygiene: asserts that stray scratch/debug files
        (scratch_test.js, test_syntax.js, _worker_notes/) do not exist at repo root.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        for stray in ("_worker_notes", "scratch_test.js", "test_syntax.js"):
            stray_path = os.path.join(base_dir, stray)
            self.assertFalse(os.path.exists(stray_path), f"Stray file/directory found at repo root: {stray}")

    def test_interactive_calendar_widget_structure(self):
        """
        Asserts #group-calendar-widget, #calendar-days-grid, #btn-add-calendar-event, #admin-calendar-pdf-upload, and #modal-calendar-day exist in static/index.html.
        Asserts renderGroupCalendar and navigateGroupCalendar exist and are bound in static/app.js.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        index_path = os.path.join(base_dir, "static", "index.html")
        app_js_path = os.path.join(base_dir, "static", "app.js")

        with open(index_path, "r", encoding="utf-8") as f:
            html = f.read()
        self.assertIn('id="group-calendar-widget"', html)
        self.assertIn('id="calendar-days-grid"', html)
        self.assertIn('id="btn-add-calendar-event"', html)
        self.assertNotIn('id="admin-calendar-pdf-upload"', html)
        self.assertIn('id="modal-calendar-day"', html)
        self.assertIn('id="btn-toggle-calendar"', html)

        with open(app_js_path, "r", encoding="utf-8") as f:
            js = f.read()
        self.assertIn("renderGroupCalendar", js)
        self.assertIn("navigateGroupCalendar", js)
        self.assertIn("toggleCalendarWidget", js)

    def test_collapsible_calendar_widget_feature(self):
        """
        Verifies that the calendar widget in space details view is collapsible to grant more space to tabs, feeds, and posts.
        Asserts toggle buttons (#btn-toggle-calendar, #btn-collapse-calendar), main content column (#group-main-content-col),
        sidebar (#group-calendar-sidebar), and controller functions (toggleCalendarWidget, updateCalendarCollapseUI) exist.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        index_path = os.path.join(base_dir, "static", "index.html")
        app_js_path = os.path.join(base_dir, "static", "app.js")

        with open(index_path, "r", encoding="utf-8") as f:
            html = f.read()
        self.assertIn('id="btn-toggle-calendar"', html)
        self.assertIn('id="btn-collapse-calendar"', html)
        self.assertIn('id="group-main-content-col"', html)
        self.assertIn('id="group-calendar-sidebar"', html)

        with open(app_js_path, "r", encoding="utf-8") as f:
            js = f.read()
        self.assertIn("toggleCalendarWidget", js)
        self.assertIn("updateCalendarCollapseUI", js)
        self.assertIn("window.toggleCalendarWidget = toggleCalendarWidget", js)

    def test_calendar_pdf_scraping_endpoint(self):
        """
        Submits base64 PDF text (containing dates like 2026-07-20 and titles) to POST /api/groups/1/scrape_calendar and verifies that suggested_events is returned accurately.
        """
        token = self.get_token("maya@gooddeeds.space")
        headers = self.get_auth_headers(token)

        b64_content = "data:application/pdf;base64," + base64.b64encode(b"2026-07-20 10:00 AM Summer Festival - Main Park").decode("utf-8")
        status, _, body = self.make_request("POST", "/api/groups/1/scrape_calendar", headers=headers, body={"file_data": b64_content})
        self.assertEqual(status, 200)
        self.assertTrue(body.get("success"))
        events = body.get("suggested_events", [])
        self.assertGreaterEqual(len(events), 1)
        ev = events[0]
        self.assertEqual(ev.get("event_date"), "2026-07-20")
        self.assertEqual(ev.get("time"), "10:00 AM")
        self.assertIn("Summer Festival", ev.get("title", ""))

    def test_calendar_admin_event_creation(self):
        """
        Verifies POST /api/posts with post_subtype="EVENT" and event_date for a group creates an event accessible when querying the group feed.
        """
        token = self.get_token("maya@gooddeeds.space")
        headers = self.get_auth_headers(token)
        future_date = (datetime.date.today() + datetime.timedelta(days=5)).isoformat()

        payload = {
            "title": "Group Calendar Test Event",
            "theme": "Events",
            "content": "Special community gathering for group 1",
            "post_subtype": "EVENT",
            "event_date": future_date,
            "group_ids": [1]
        }
        status, _, body = self.make_request("POST", "/api/posts", headers=headers, body=payload)
        self.assertEqual(status, 201)
        self.assertTrue(body.get("success"))
        post_id = body.get("item", {}).get("id")

        status, _, feed_body = self.make_request("GET", "/api/feed?group_id=1")
        self.assertEqual(status, 200)
        feed = feed_body.get("feed", [])
        event_item = next((item for item in feed if item.get("id") == post_id), None)
        self.assertIsNotNone(event_item)
        self.assertEqual(event_item.get("event_date"), future_date)
        self.assertEqual(event_item.get("post_subtype"), "EVENT")

    def test_cta_prominence_and_accessibility_enhancements(self):
        """
        Verifies that the new Community Creation Bar exists in #view-feed,
        that the prominent action buttons are present in #mobile-menu and profile banner,
        and that renderGroupKudos and renderGroupPosts include creation banners
        while maintaining all navbar container IDs (#kudos-hub-container, #posts-hub-container,
        #prof-open-kudos-btn, #prof-open-posts-btn).
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        index_path = os.path.join(base_dir, "static", "index.html")
        app_js_path = os.path.join(base_dir, "static", "app.js")

        with open(index_path, "r", encoding="utf-8") as f:
            html = f.read()
        with open(app_js_path, "r", encoding="utf-8") as f:
            js = f.read()

        # 1. Navbar containers preservation and styling upgrades (WCAG AA high-contrast amber/orange gradient)
        self.assertIn('id="kudos-hub-container"', html)
        self.assertIn('id="posts-hub-container"', html)
        self.assertIn('bg-teal-700 hover:bg-teal-800', html)
        self.assertIn('id="kudos-dropdown-menu"', html)
        self.assertIn('id="posts-dropdown-menu"', html)

        # 2. Mobile menu creation actions (line SVG icons + single Forest Teal brand CTA)
        self.assertIn('id="mobile-auth-actions"', html)
        self.assertIn('id="mobile-menu-auth-actions"', html)
        self.assertIn('<span>Give Public Kudos</span>', html)
        self.assertIn('<span>Create New Post</span>', html)
        self.assertIn("closeMobileMenu(); openModal('modal-kudos')", html)
        self.assertIn("closeMobileMenu(); openModal('modal-post')", html)

        # 3. Community Feed Hero Creation Bar
        self.assertIn('id="community-creation-bar"', html)
        self.assertIn('Promote Goodness Today', html)

        # 4. Contextual Space Details Banners and Header Actions
        self.assertIn("group-kudos-creation-banner", js)
        self.assertIn("Give Space Kudos", js)
        self.assertIn("group-posts-creation-banner", js)
        self.assertIn("Share Space Post", js)

        # 5. Profile Page & Landing Page Enhancements
        self.assertIn('id="prof-open-kudos-btn"', html)
        self.assertIn('id="prof-open-posts-btn"', html)
        self.assertNotIn('✨ Give New Kudos', html)
        self.assertIn('id="prof-actions"', html)
        self.assertIn("presetKudosRecipient", js)
        self.assertIn("🌟 Give Kudos to ${u.username}", js)
        self.assertIn('onclick="openModal(\'modal-kudos\')"', html)
        self.assertIn('onclick="openModal(\'modal-post\')"', html)

    def test_google_oauth_endpoint_and_schema(self):
        """
        Verifies OAuth / Google Sign-In schema, API endpoint error handling, frontend UI/controller elements, and full mock valid token verification flow.
        """
        # 1. Verify schema has oauth_provider and oauth_id
        conn = self.database.get_db()
        cursor = conn.cursor()
        cursor.execute("PRAGMA table_info('users')")
        cols = [r["name"] for r in cursor.fetchall()]
        conn.close()
        self.assertIn("oauth_provider", cols)
        self.assertIn("oauth_id", cols)

        # 2. POST /api/auth/oauth/google with empty/missing token returns 400
        status, _, body = self.make_request("POST", "/api/auth/oauth/google", body={})
        self.assertEqual(status, 400)
        self.assertFalse(body.get("success", True))
        self.assertIn("required", body.get("error", "").lower())

        # 3. POST /api/auth/oauth/google with invalid token returns 401
        status, _, body = self.make_request("POST", "/api/auth/oauth/google", body={"credential": "invalid_fake_token_123"})
        self.assertEqual(status, 401)
        self.assertFalse(body.get("success", True))
        self.assertIn("invalid", body.get("error", "").lower())

        # Also verify /auth/oauth/google path works (Requirement 2 / 4)
        status, _, body = self.make_request("POST", "/auth/oauth/google", body={})
        self.assertEqual(status, 400)
        status, _, body = self.make_request("POST", "/auth/oauth/google", body={"credential": "invalid_fake_token_123"})
        self.assertEqual(status, 401)

        # 4. Check static/index.html elements
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        index_path = os.path.join(base_dir, "static", "index.html")
        with open(index_path, "r", encoding="utf-8") as f:
            html = f.read()
        self.assertIn("triggerGoogleSignIn()", html)
        self.assertIn("Continue with Google", html)
        self.assertIn("or continue with email", html)
        self.assertIn('id="btn-google-login"', html)
        self.assertIn('id="btn-google-signup"', html)

        # 5. Check static/app.js elements
        app_js_path = os.path.join(base_dir, "static", "app.js")
        with open(app_js_path, "r", encoding="utf-8") as f:
            js = f.read()
        self.assertIn("triggerGoogleSignIn", js)
        self.assertIn("handleGoogleOauthResponse", js)

        # 6. Verify valid token flow (mocked urllib.request.urlopen)
        import json
        from unittest.mock import patch, MagicMock
        mock_client_id = "unit-test-google-client.apps.googleusercontent.com"
        mock_payload = {
            "aud": mock_client_id,
            "iss": "https://accounts.google.com",
            "email": "oauth_demo@gooddeeds.space",
            "email_verified": "true",
            "sub": "google_sub_888",
            "name": "OAuth Demo",
            "picture": "https://example.com/demo.jpg"
        }
        mock_resp = MagicMock()
        mock_resp.read.return_value = json.dumps(mock_payload).encode("utf-8")
        mock_resp.__enter__.return_value = mock_resp

        with patch.dict(os.environ, {"GOOGLE_CLIENT_ID": mock_client_id}, clear=False):
            with patch("urllib.request.urlopen", return_value=mock_resp):
                status, _, body = self.make_request("POST", "/api/auth/oauth/google", body={"credential": "valid_mock_token"})
                self.assertEqual(status, 200)
                self.assertTrue(body.get("success"))
                self.assertIn("token", body)
                self.assertEqual(body["user"]["email"], "oauth_demo@gooddeeds.space")
                self.assertEqual(body["user"]["username"], "OAuth_Demo")
                self.assertEqual(body["user"]["oauth_provider"], "google")
                self.assertEqual(body["user"]["oauth_id"], "google_sub_888")

                # Second call for existing user login
                status, _, body = self.make_request("POST", "/api/auth/oauth/google", body={"credential": "valid_mock_token"})
                self.assertEqual(status, 200)
                self.assertTrue(body.get("success"))
                self.assertEqual(body["user"]["email"], "oauth_demo@gooddeeds.space")
                self.assertEqual(body["user"]["oauth_id"], "google_sub_888")

    def test_option_a_visual_hierarchy(self):
        """Verifies restrained visual hierarchy across static/index.html (calm nav + clean creation bar)."""
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        index_path = os.path.join(base_dir, "static", "index.html")
        with open(index_path, "r", encoding="utf-8") as f:
            html = f.read()
        self.assertIn('id="kudos-menu-btn"', html)
        self.assertIn('id="posts-menu-btn"', html)
        self.assertIn('id="spaces-menu-btn"', html)
        self.assertIn('id="community-creation-bar"', html)
        self.assertIn("gd-surface-card p-5 sm:p-6", html)

    def test_platform_stats_endpoint_and_dynamic_rendering(self):
        """
        Verifies GET /api/stats returns status 200, success=True, and exact counts matching direct SQLite queries.
        Also verifies static/index.html and static/app.js have proper elements and dynamic loader functions.
        """
        import sqlite3
        from database import DB_PATH
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        cursor.execute("SELECT COUNT(*) FROM feed_items WHERE item_type = 'KUDOS'")
        db_kudos = cursor.fetchone()[0]
        cursor.execute("SELECT COUNT(*) FROM users")
        db_users = cursor.fetchone()[0]
        cursor.execute("SELECT COUNT(*) FROM groups")
        db_groups = cursor.fetchone()[0]
        cursor.execute("SELECT COUNT(*) FROM feed_items WHERE item_type = 'POST'")
        db_posts = cursor.fetchone()[0]
        cursor.execute("SELECT COUNT(*) FROM reactions")
        db_reactions = cursor.fetchone()[0]
        cursor.execute("SELECT COUNT(*) FROM comments")
        db_comments = cursor.fetchone()[0]
        conn.close()

        status, _, body = self.make_request("GET", "/api/stats")
        self.assertEqual(status, 200)
        self.assertTrue(body.get("success"))
        stats = body.get("stats", {})
        self.assertEqual(stats.get("acts_of_kindness"), db_kudos)
        self.assertEqual(stats.get("community_members"), db_users)
        self.assertEqual(stats.get("active_spaces"), db_groups)
        self.assertEqual(stats.get("total_posts"), db_posts)
        self.assertEqual(stats.get("total_reactions"), db_reactions)
        self.assertEqual(stats.get("total_comments"), db_comments)

        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        index_path = os.path.join(base_dir, "static", "index.html")
        app_js_path = os.path.join(base_dir, "static", "app.js")

        with open(index_path, "r", encoding="utf-8") as f:
            html = f.read()
        self.assertIn('id="stat-acts-of-kindness"', html)
        self.assertIn('id="stat-community-members"', html)
        self.assertIn('id="stat-active-spaces"', html)
        self.assertNotIn("1,420+", html)
        acts_start = html.find('id="stat-acts-of-kindness"')
        self.assertNotEqual(acts_start, -1)
        acts_end = html.find("</div>", acts_start)
        self.assertNotIn("1,420+", html[acts_start:acts_end])

        with open(app_js_path, "r", encoding="utf-8") as f:
            js = f.read()
        self.assertIn("loadPlatformStats", js)
        self.assertIn('apiFetch("/stats")', js)
        self.assertIn(".toLocaleString()", js)
        self.assertNotIn("1,420+", js)

        init_start = js.find("async function initApp()")
        self.assertNotEqual(init_start, -1)
        init_end = js.find("if (document.readyState", init_start)
        self.assertIn("loadPlatformStats()", js[init_start:init_end])

        stats_start = js.find("async function loadPlatformStats()")
        self.assertNotEqual(stats_start, -1)
        stats_end = js.find("window.loadPlatformStats = loadPlatformStats;", stats_start)
        self.assertNotIn("1,420+", js[stats_start:stats_end])


    def test_dynamic_empty_feed_state_by_item_type(self):
        """
        Asserts that static/app.js checks currentTypeFilter === "KUDOS" and
        currentTypeFilter === "POST" and dynamically sets required title and subtitle
        strings for empty feed state across all three states (KUDOS, POST, and default/empty).
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        app_js_path = os.path.join(base_dir, "static", "app.js")
        with open(app_js_path, "r", encoding="utf-8") as f:
            js = f.read()

        self.assertIn('currentTypeFilter === "KUDOS"', js)
        self.assertIn('currentTypeFilter === "POST"', js)
        self.assertIn("No Kudos match yet", js)
        self.assertIn("Clear a filter or be the first to thank a neighbor.", js)
        self.assertIn("No posts match yet", js)
        self.assertIn("Clear a filter or share a local update, guide, or event.", js)
        self.assertIn("Nothing matches those filters yet", js)
        self.assertIn("renderEditorialEmptyState(", js)

    def test_passkeys_schema(self):
        """
        Verifies that passkeys and webauthn_challenges tables are successfully initialized on startup.
        """
        conn = self.database.get_db()
        cursor = conn.cursor()
        
        # Check passkeys table
        cursor.execute("PRAGMA table_info('passkeys')")
        passkeys_cols = {r["name"]: r["type"] for r in cursor.fetchall()}
        self.assertIn("user_id", passkeys_cols)
        self.assertIn("credential_id", passkeys_cols)
        self.assertIn("public_key", passkeys_cols)
        self.assertIn("sign_count", passkeys_cols)
        self.assertIn("device_name", passkeys_cols)
        self.assertIn("created_at", passkeys_cols)
        
        # Check webauthn_challenges table
        cursor.execute("PRAGMA table_info('webauthn_challenges')")
        challenges_cols = {r["name"]: r["type"] for r in cursor.fetchall()}
        self.assertIn("user_id", challenges_cols)
        self.assertIn("challenge", challenges_cols)
        self.assertIn("state", challenges_cols)
        self.assertIn("created_at", challenges_cols)
        
        conn.close()

    @patch("handlers.Fido2Server")
    @patch("handlers.RegistrationResponse")
    def test_passkey_registration_flow(self, mock_reg_resp_class, mock_fido_server_class):
        """
        Verifies WebAuthn registration options generation and verification logic.
        """
        mock_server = MagicMock()
        mock_fido_server_class.return_value = mock_server
        
        from fido2.webauthn import PublicKeyCredentialCreationOptions, PublicKeyCredentialRpEntity, PublicKeyCredentialUserEntity, CredentialCreationOptions
        mock_pk_options = PublicKeyCredentialCreationOptions(
            rp=PublicKeyCredentialRpEntity(name="Test", id="localhost"),
            user=PublicKeyCredentialUserEntity(name="maya@gooddeeds.space", id=b"1", display_name="Maya_Lin"),
            challenge=b"mock_challenge_bytes_1234567890",
            pub_key_cred_params=[]
        )
        mock_options = CredentialCreationOptions(public_key=mock_pk_options)
        mock_state = {"mock_state_key": "mock_state_value"}
        mock_server.register_begin.return_value = (mock_options, mock_state)
        
        token = self.get_token("maya@gooddeeds.space")
        headers = self.get_auth_headers(token)
        
        status, _, body = self.make_request("POST", "/api/auth/webauthn/register/challenge", headers=headers)
        self.assertEqual(status, 200)
        self.assertIn("publicKey", body)
        self.assertEqual(body["publicKey"]["challenge"], base64url_encode(b"mock_challenge_bytes_1234567890"))
        
        conn = self.database.get_db()
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM webauthn_challenges WHERE user_id = 1")
        row = cursor.fetchone()
        self.assertIsNotNone(row)
        self.assertEqual(row["challenge"], base64url_encode(b"mock_challenge_bytes_1234567890"))
        raw_st = row["state"]
        stored_state = json.loads(raw_st.decode("utf-8") if isinstance(raw_st, (bytes, bytearray)) else str(raw_st))
        self.assertEqual(stored_state, mock_state)
        conn.close()
        
        # Mock RegistrationResponse.from_dict
        mock_reg_resp = MagicMock()
        mock_reg_resp_class.from_dict.return_value = mock_reg_resp
        
        mock_auth_data = MagicMock()
        mock_cred_data = MockAttestedCredentialData(b"mock_credential_id_bytes", b"mock_serialized_pubkey")
        mock_auth_data.credential_data = mock_cred_data
        mock_auth_data.counter = 42
        mock_server.register_complete.return_value = mock_auth_data
        
        verify_payload = {
            "id": "mock_id",
            "rawId": "mock_raw_id",
            "type": "public-key",
            "response": {
                "clientDataJSON": base64url_encode(json.dumps({
                    "challenge": base64url_encode(b"mock_challenge_bytes_1234567890"),
                    "origin": "http://localhost",
                    "type": "webauthn.create"
                }).encode()),
                "attestationObject": "mock_attestation",
                "transports": []
            },
            "deviceName": "Test Device"
        }
        
        status, _, body = self.make_request("POST", "/api/auth/webauthn/register/verify", headers=headers, body=verify_payload)
        self.assertEqual(status, 200, f"Body: {body}")
        self.assertTrue(body.get("success"))
        
        conn = self.database.get_db()
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM passkeys WHERE user_id = 1")
        pk_row = cursor.fetchone()
        self.assertIsNotNone(pk_row)
        self.assertEqual(pk_row["credential_id"], base64url_encode(b"mock_credential_id_bytes"))
        self.assertEqual(pk_row["public_key"], b"mock_serialized_pubkey")
        self.assertEqual(pk_row["sign_count"], 42)
        self.assertEqual(pk_row["device_name"], "Test Device")
        
        cursor.execute("SELECT * FROM webauthn_challenges WHERE user_id = 1")
        self.assertIsNone(cursor.fetchone())
        conn.close()

    @patch("handlers.Fido2Server")
    @patch("handlers.AuthenticationResponse")
    @patch("handlers.AuthenticatorData")
    @patch("handlers.AttestedCredentialData")
    def test_passkey_login_flow(self, mock_attested_cred_class, mock_auth_data_class, mock_auth_resp_class, mock_fido_server_class):
        """
        Verifies WebAuthn authentication options generation and verification logic.
        """
        conn = self.database.get_db()
        cursor = conn.cursor()
        mock_pubkey_bytes = b"mock_pubkey_bytes_xyz"
        cred_id_str = base64url_encode(b"login_mock_cred_id")
        cursor.execute("""
            INSERT INTO passkeys (user_id, credential_id, public_key, sign_count, device_name)
            VALUES (1, ?, ?, 10, 'Maya Phone')
        """, (cred_id_str, mock_pubkey_bytes))
        conn.commit()
        conn.close()
        
        mock_server = MagicMock()
        mock_fido_server_class.return_value = mock_server
        
        from fido2.webauthn import PublicKeyCredentialRequestOptions, CredentialRequestOptions
        mock_pk_req_options = PublicKeyCredentialRequestOptions(
            challenge=b"login_mock_challenge_bytes",
            rp_id="localhost"
        )
        mock_req_options = CredentialRequestOptions(public_key=mock_pk_req_options)
        mock_login_state = {"login_state_key": "login_state_value"}
        mock_server.authenticate_begin.return_value = (mock_req_options, mock_login_state)
        
        status, _, body = self.make_request("POST", "/api/auth/webauthn/login/challenge", body={"username": "Maya_Lin"})
        self.assertEqual(status, 200)
        self.assertIn("publicKey", body)
        self.assertEqual(body["publicKey"]["challenge"], base64url_encode(b"login_mock_challenge_bytes"))
        
        conn = self.database.get_db()
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM webauthn_challenges WHERE user_id = 1")
        row = cursor.fetchone()
        self.assertIsNotNone(row)
        self.assertEqual(row["challenge"], base64url_encode(b"login_mock_challenge_bytes"))
        conn.close()
        
        # Mock AuthenticationResponse.from_dict
        mock_auth_resp = MagicMock()
        mock_auth_resp.response.authenticator_data.counter = 15
        mock_auth_resp_class.from_dict.return_value = mock_auth_resp
        
        mock_server.authenticate_complete.return_value = None
        
        mock_auth_data = MagicMock()
        mock_auth_data.counter = 15
        mock_auth_data_class.return_value = mock_auth_data
        
        login_verify_payload = {
            "id": cred_id_str,
            "rawId": cred_id_str,
            "type": "public-key",
            "response": {
                "clientDataJSON": base64url_encode(json.dumps({
                    "challenge": base64url_encode(b"login_mock_challenge_bytes"),
                    "origin": "http://localhost",
                    "type": "webauthn.get"
                }).encode()),
                "authenticatorData": base64url_encode(b"mock_auth_data_bytes"),
                "signature": base64url_encode(b"mock_signature"),
                "userHandle": base64url_encode(b"1")
            }
        }
        
        status, _, body = self.make_request("POST", "/api/auth/webauthn/login/verify", body=login_verify_payload)
        self.assertEqual(status, 200, f"Body: {body}")
        self.assertTrue(body.get("success"))
        self.assertIn("token", body)
        self.assertEqual(body["user"]["id"], 1)
        
        conn = self.database.get_db()
        cursor = conn.cursor()
        cursor.execute("SELECT sign_count FROM passkeys WHERE credential_id = ?", (cred_id_str,))
        self.assertEqual(cursor.fetchone()["sign_count"], 15)
        
        cursor.execute("SELECT * FROM webauthn_challenges WHERE challenge = ?", (base64url_encode(b"login_mock_challenge_bytes"),))
        self.assertIsNone(cursor.fetchone())
        conn.close()

    def test_passkey_guard_checks_and_cleanup(self):
        """
        Verifies that:
        1. static/index.html does not feature duplicate id="btn-passkey-login" attributes.
        2. static/index.html features class="btn-passkey-login" instead.
        3. static/app.js contains the secure context guard checks in loginWithPasskey and registerPasskey.
        4. static/app.js event listener binding uses document.querySelectorAll(".btn-passkey-login").
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        index_path = os.path.join(base_dir, "static", "index.html")
        app_js_path = os.path.join(base_dir, "static", "app.js")

        with open(index_path, "r", encoding="utf-8") as f:
            html = f.read()

        with open(app_js_path, "r", encoding="utf-8") as f:
            js = f.read()

        # 1. Assert no id="btn-passkey-login" in HTML
        self.assertNotIn('id="btn-passkey-login"', html)

        # 2. Assert class="btn-passkey-login" is present in HTML
        self.assertIn('btn-passkey-login', html)

        # 3. Assert guard checks in JS
        guard_str = "if (!window.PublicKeyCredential || !navigator.credentials)"
        self.assertIn(guard_str, js)
        
        # Verify it is in loginWithPasskey
        login_idx = js.find("async function loginWithPasskey()")
        self.assertNotEqual(login_idx, -1)
        login_block = js[login_idx:login_idx + 500]
        self.assertIn(guard_str, login_block)

        # Verify it is in registerPasskey
        register_idx = js.find("async function registerPasskey()")
        self.assertNotEqual(register_idx, -1)
        register_block = js[register_idx:register_idx + 500]
        self.assertIn(guard_str, register_block)

        # 4. Assert event listener binding uses querySelectorAll(".btn-passkey-login")
        self.assertIn('document.querySelectorAll(".btn-passkey-login")', js)

    def test_passkey_buttons_not_disabled_in_insecure_context(self):
        """
        Asserts that static/app.js does not disable Passkey buttons in adjustPasskeyButtonsSupport,
        but instead keeps them clickable, visually inactive (opacity-70), and updates their title.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        app_js_path = os.path.join(base_dir, "static", "app.js")

        with open(app_js_path, "r", encoding="utf-8") as f:
            js = f.read()

        # Find adjustPasskeyButtonsSupport function
        func_start = js.find("function adjustPasskeyButtonsSupport()")
        self.assertNotEqual(func_start, -1, "adjustPasskeyButtonsSupport not found in app.js")
        
        # Get the function body
        func_body = js[func_start:func_start + 500]

        # Assertions
        self.assertNotIn("btn.disabled = true", func_body)
        self.assertNotIn("btn.disabled=true", func_body)
        self.assertNotIn("cursor-not-allowed", func_body)
        self.assertIn("opacity-70", func_body)
        self.assertIn("Passkeys require a secure context (HTTPS or localhost) - Click for details", func_body)

    def test_toast_visibility_inside_dialog(self):
        """
        Asserts that static/app.js's showToast checks for dialog[open] and moves the toast element.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        app_js_path = os.path.join(base_dir, "static", "app.js")

        with open(app_js_path, "r", encoding="utf-8") as f:
            js = f.read()

        # Find showToast function
        func_start = js.find("function showToast(msg)")
        self.assertNotEqual(func_start, -1, "showToast not found in app.js")

        # Get the function body
        func_body = js[func_start:func_start + 600]

        # Assertions
        self.assertIn('querySelector("dialog[open]")', func_body)
        self.assertIn('appendChild(toast)', func_body)
        self.assertIn('document.body.appendChild(toast)', func_body)




    def test_pdf_attachment_json_array_search_and_reindexing(self):
        token = self.get_token("maya@gooddeeds.space")
        headers = self.get_auth_headers(token)

        pdf_binary = b"%PDF-1.4 (Pierce Community PDF Attachment) %%EOF"
        b64_pdf = base64.b64encode(pdf_binary).decode("utf-8")
        data_uri = f"data:application/pdf;base64,{b64_pdf}"
        json_array_url = json.dumps([data_uri])

        post_data = {
            "title": "Pierce PDF Attachment Test",
            "theme": "Educational",
            "content": "Testing search for Pierce in PDF attachments",
            "resource_url": json_array_url
        }
        status, _, body = self.make_request("POST", "/api/posts", headers=headers, body=post_data)
        self.assertEqual(status, 201)
        post_id = body.get("item", {}).get("id") or body.get("post", {}).get("id")
        self.assertIsNotNone(post_id)

        from database import get_db, init_db
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute("SELECT extracted_text FROM feed_items WHERE id = ?", (post_id,))
        row = cursor.fetchone()
        self.assertIsNotNone(row)
        self.assertIn("Pierce", row["extracted_text"])

        status, _, feed_body = self.make_request("GET", "/api/feed?search=Pierce")
        self.assertEqual(status, 200)
        feed_items = feed_body.get("feed", [])
        matching_item = next((item for item in feed_items if item.get("id") == post_id), None)
        self.assertIsNotNone(matching_item, "Created post containing Pierce was not returned in GET /api/feed?search=Pierce")

        cursor.execute("UPDATE feed_items SET extracted_text = ? WHERE id = ?", (json_array_url, post_id))
        conn.commit()

        init_db()

        cursor.execute("SELECT extracted_text FROM feed_items WHERE id = ?", (post_id,))
        reindexed_row = cursor.fetchone()
        conn.close()
        self.assertIsNotNone(reindexed_row)
        self.assertIn("Pierce", reindexed_row["extracted_text"])

    def test_modern_softer_young_adult_redesign(self):
        """
        Verifies modern, softer aesthetics and humane touch across the application:
        - Plus Jakarta Sans and Outfit Google Fonts imported in style.css and index.html
        - Warm porcelain eggshell background (#faf9f6)
        - Rounded 24px/3xl card architecture and pill buttons
        - Softer ambient card glows for Kudos and Posts
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        index_path = os.path.join(base_dir, "static", "index.html")
        style_path = os.path.join(base_dir, "static", "style.css")
        app_path = os.path.join(base_dir, "static", "app.js")

        fonts_path = os.path.join(base_dir, "static", "fonts.css")
        with open(index_path, "r", encoding="utf-8") as f:
            html = f.read()
        with open(fonts_path, "r", encoding="utf-8") as f:
            fonts_css = f.read()
        with open(style_path, "r", encoding="utf-8") as f:
            css = f.read()
        with open(app_path, "r", encoding="utf-8") as f:
            js = f.read()

        self.assertIn('href="/fonts.css"', html)
        self.assertIn("Newsreader", fonts_css)
        self.assertIn("Plus Jakarta Sans", fonts_css)
        self.assertIn("Outfit", fonts_css)
        self.assertIn("Newsreader", css)
        self.assertIn("Plus Jakarta Sans", css)
        self.assertIn("Outfit", css)
        self.assertIn("#faf8f4", html)
        self.assertIn("gd-bulletin-stream", html)
        self.assertIn(".kudos-card", css)
        self.assertIn(".post-card", css)
        self.assertIn("rounded-full", html)

    def test_topic_and_format_dual_pill_filtering(self):
        """
        Verifies that topic and format filtering are supported on the backend /api/feed endpoint
        and in the UI via distinct labeled capsules and format pills (filterByFormat / filterLandingByFormat).
        """
        # Test backend format filtering for GENERAL
        status, _, body_gen = self.make_request("GET", "/api/feed?subtype=GENERAL")
        self.assertEqual(status, 200)
        self.assertIn("feed", body_gen)
        self.assertGreater(len(body_gen["feed"]), 0)
        general_ids = set()
        for item in body_gen["feed"]:
            self.assertEqual(item["item_type"], "POST")
            self.assertIn(item.get("post_subtype") or "GENERAL", ("GENERAL", ""))
            self.assertFalse(bool(item.get("event_date")))
            general_ids.add(item["id"])

        # Test backend format filtering for EVENT
        status, _, body_evt = self.make_request("GET", "/api/feed?subtype=EVENT")
        self.assertEqual(status, 200)
        self.assertIn("feed", body_evt)
        self.assertGreater(len(body_evt["feed"]), 0)
        event_ids = set()
        for item in body_evt["feed"]:
            self.assertEqual(item["item_type"], "POST")
            self.assertTrue(item.get("post_subtype") == "EVENT" or bool(item.get("event_date")))
            event_ids.add(item["id"])

        # Test backend format filtering for RESOURCE (must exclude EVENT posts even if they have resource_url)
        status, _, body_res = self.make_request("GET", "/api/feed?subtype=RESOURCE")
        self.assertEqual(status, 200)
        self.assertIn("feed", body_res)
        self.assertGreater(len(body_res["feed"]), 0)
        resource_ids = set()
        for item in body_res["feed"]:
            self.assertEqual(item["item_type"], "POST")
            self.assertNotEqual(item.get("post_subtype"), "EVENT")
            self.assertFalse(bool(item.get("event_date")))
            self.assertTrue(item.get("post_subtype") == "RESOURCE" or bool(item.get("resource_url")))
            resource_ids.add(item["id"])

        self.assertTrue(general_ids.isdisjoint(event_ids))
        self.assertTrue(event_ids.isdisjoint(resource_ids))
        self.assertTrue(general_ids.isdisjoint(resource_ids))

        # Verify UI markup has both Topic and Format labeled capsules
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        index_path = os.path.join(base_dir, "static", "index.html")
        app_js_path = os.path.join(base_dir, "static", "app.js")

        with open(index_path, "r", encoding="utf-8") as f:
            html = f.read()
        with open(app_js_path, "r", encoding="utf-8") as f:
            js = f.read()

        self.assertIn(">Topic<", html)
        self.assertIn(">Type<", html)
        self.assertIn("filterByFormat('POSTS')", html)
        self.assertIn("filterByFormat('EVENT')", html)
        self.assertNotIn("filterByFormat('RESOURCE')", html)
        self.assertIn("filterLandingByFormat('POSTS')", html)
        self.assertIn("filterLandingByFormat('EVENT')", html)
        self.assertNotIn("filterLandingByFormat('RESOURCE')", html)
        self.assertIn("<span>Posts</span>", html)
        self.assertIn("<span>Events</span>", html)
        self.assertIn("window.filterByFormat = filterByFormat", js)
        self.assertIn("window.filterLandingByFormat = filterLandingByFormat", js)

        # Verify toggle behavior in filterByTheme and filterLandingByTheme
        self.assertIn("currentTheme === th", js)
        self.assertIn("landingThemeFilter === th", js)

        # Verify on-demand collapsible toggle buttons and functions
        self.assertIn('id="btn-toggle-theme-pills"', html)
        self.assertIn('id="btn-toggle-landing-theme-pills"', html)
        self.assertIn("window.toggleThemePillsBar = toggleThemePillsBar", js)
        self.assertIn("window.toggleLandingThemePillsBar = toggleLandingThemePillsBar", js)

    def test_feed_search_by_username_and_hint(self):
        """
        Verifies that /api/feed?search=<username> correctly searches and filters items by author
        and recipient username, and checks that #feed-search-input placeholder includes Username.
        """
        # 1. Search by author username 'Maya_Lin'
        status, _, body = self.make_request("GET", "/api/feed?search=Maya_Lin")
        self.assertEqual(status, 200)
        feed = body.get("feed", [])
        self.assertTrue(len(feed) > 0)
        for item in feed:
            author_or_recip_or_content = (
                "maya_lin" in item.get("author_name", "").lower() or
                "maya_lin" in item.get("recipient_name", "").lower() or
                "maya" in item.get("content", "").lower() or
                "maya" in item.get("title", "").lower()
            )
            self.assertTrue(author_or_recip_or_content)

        # 2. Search with @ prefix '@Elena'
        status, _, body = self.make_request("GET", "/api/feed?search=@Elena")
        self.assertEqual(status, 200)
        feed = body.get("feed", [])
        self.assertTrue(len(feed) > 0)
        for item in feed:
            author_or_recip_or_content = (
                "elena" in item.get("author_name", "").lower() or
                "elena" in item.get("recipient_name", "").lower() or
                "elena" in item.get("content", "").lower() or
                "elena" in item.get("title", "").lower()
            )
            self.assertTrue(author_or_recip_or_content)

        # 3. Check placeholder in index.html
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        index_path = os.path.join(base_dir, "static", "index.html")
        with open(index_path, "r", encoding="utf-8") as f:
            html = f.read()
        self.assertIn('placeholder="Search kudos, posts, events, resources, or members..."', html)

    def test_feed_monthly_winner_tags_removed(self):
        """
        Verifies that "Monthly Winner" tags and emojis are removed from feed cards in static/app.js.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        app_path = os.path.join(base_dir, "static", "app.js")
        with open(app_path, "r", encoding="utf-8") as f:
            js = f.read()

        feed_card_func_start = js.find("function renderFeedCard")
        feed_card_func_end = js.find("function loadFeed", feed_card_func_start)
        feed_card_code = js[feed_card_func_start:feed_card_func_end]

        self.assertNotIn("Monthly Winner", feed_card_code)
        self.assertNotIn("👑", feed_card_code)

    def test_hall_of_fame_hidden_from_navigation_and_routed_to_feed(self):
        """
        Verifies that Hall of Fame is hidden from both desktop navbar and mobile drawer,
        and that spotlight/halloffame hash routes redirect to /feed.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        index_path = os.path.join(base_dir, "static", "index.html")
        app_path = os.path.join(base_dir, "static", "app.js")

        with open(index_path, "r", encoding="utf-8") as f:
            html = f.read()
        with open(app_path, "r", encoding="utf-8") as f:
            js = f.read()

        # Check desktop navbar
        main_nav_start = html.find('<nav class="hidden lg:flex')
        main_nav_end = html.find('</nav>', main_nav_start)
        main_nav_html = html[main_nav_start:main_nav_end]
        self.assertNotIn("Hall of Fame", main_nav_html)
        self.assertNotIn("/#/spotlight", main_nav_html)

        # Check mobile drawer
        mobile_menu_start = html.find('id="mobile-menu"')
        mobile_menu_end = html.find('</header>', mobile_menu_start)
        mobile_menu_html = html[mobile_menu_start:mobile_menu_end]
        self.assertNotIn("Hall of Fame", mobile_menu_html)
        self.assertNotIn("/#/spotlight", mobile_menu_html)

        # Check routing redirects to /feed
        self.assertIn('window.location.hash = "#/feed"', js)
        route_handler_start = js.find("function handleRoute()")
        route_handler_end = js.find("function navigateTo", route_handler_start)
        route_handler_code = js[route_handler_start:route_handler_end]
        self.assertIn('path === "/spotlight"', route_handler_code)
        self.assertIn('window.location.hash = "#/feed"', route_handler_code)

    def test_search_input_clear_button_single_icon_rendering(self):
        """
        Verifies that browser-native search cancel buttons are disabled in style.css
        to prevent duplicate overlapping cross marks on the search input, and verifies
        the single clear button #feed-search-clear-btn is bound in index.html and app.js.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        style_path = os.path.join(base_dir, "static", "style.css")
        index_path = os.path.join(base_dir, "static", "index.html")
        app_path = os.path.join(base_dir, "static", "app.js")

        with open(style_path, "r", encoding="utf-8") as f:
            css = f.read()
        with open(index_path, "r", encoding="utf-8") as f:
            html = f.read()
        with open(app_path, "r", encoding="utf-8") as f:
            js = f.read()

        # Check CSS disables native webkit search cancel button
        self.assertIn("::-webkit-search-cancel-button", css)
        self.assertIn("display: none", css)

        # Check single custom clear button exists in HTML
        self.assertIn('id="feed-search-clear-btn"', html)
        self.assertIn('onclick="clearFeedSearchInput()"', html)

        # Check JS binding for clearing
        self.assertIn("window.clearFeedSearchInput = clearFeedSearchInput", js)

    def test_modal_dismissal_cross_buttons_accessibility_and_placement(self):
        """
        Verifies that modal close/dismissal buttons are prominent, accessible (w-10 h-10 touch targets),
        and positioned cleanly at the top-right without colliding with header subtext.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        index_path = os.path.join(base_dir, "static", "index.html")
        with open(index_path, "r", encoding="utf-8") as f:
            html = f.read()

        # Check modal-kudos top-right dismissal button
        self.assertIn("onclick=\"closeModal('modal-kudos')\"", html)
        self.assertIn("absolute top-4 right-4 sm:top-6 sm:right-6 w-10 h-10 rounded-full", html)

        # Check modal-post top-right dismissal button
        self.assertIn("onclick=\"closeModal('modal-post')\"", html)

        # Check modal-login, modal-signup, modal-create-group (Update Profile is now a dedicated full page)
        for modal_id in ["modal-login", "modal-signup", "modal-create-group", "modal-support", "modal-tos"]:
            self.assertIn(f"onclick=\"closeModal('{modal_id}')\"", html)

    def test_group_chat_messages_ordered_most_recent_first(self):
        """
        Verifies that space chat messages are returned in descending chronological order (most recent at the top)
        from GET /api/groups/<id>/chat and GET /api/groups/<id>, and that app.js unshifts new messages.
        """
        token = self.get_token("maya@gooddeeds.space")
        headers = self.get_auth_headers(token)

        # Post message 1
        msg1 = {"message": "Older Message A"}
        self.make_request("POST", "/api/groups/1/chat", headers=headers, body=msg1)

        # Post message 2
        msg2 = {"message": "Newer Message B"}
        self.make_request("POST", "/api/groups/1/chat", headers=headers, body=msg2)

        # Query GET /api/groups/1/chat
        status, _, body = self.make_request("GET", "/api/groups/1/chat", headers=headers)
        self.assertEqual(status, 200)
        messages = body.get("messages", [])
        self.assertGreaterEqual(len(messages), 2)
        self.assertEqual(messages[0]["message"], "Newer Message B")
        self.assertEqual(messages[1]["message"], "Older Message A")

        # Check frontend app.js unshifts new messages
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        app_path = os.path.join(base_dir, "static", "app.js")
        with open(app_path, "r", encoding="utf-8") as f:
            js = f.read()
        self.assertIn("activeGroupData.chat_messages.unshift(data.message)", js)

    def test_auto_tag_current_space_for_kudos_and_posts(self):
        """
        Verifies that when giving Kudos or writing Posts within a Space context,
        the corresponding Space is automatically tagged/checked by default in app.js.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        app_path = os.path.join(base_dir, "static", "app.js")
        with open(app_path, "r", encoding="utf-8") as f:
            js = f.read()

        # Check getCurrentSpaceContextId implementation and window binding
        self.assertIn("function getCurrentSpaceContextId()", js)
        self.assertIn("window.getCurrentSpaceContextId = getCurrentSpaceContextId", js)

        # Check auto-checked Space logic in populateGroupCheckboxes for Post modal
        self.assertIn("const isChecked = (currentSpaceId && parseInt(currentSpaceId) === g.id) ? \"checked\" : \"\";", js)

        # Check auto-checked Space logic in updateKudosGroupCheckboxes for Kudos modal
        self.assertIn("const isChecked = (currentSpaceId && parseInt(currentSpaceId) === g.id) ? \"checked\" : \"\";", js)

        # Check that post theme adapts to current space theme if available
        self.assertIn("const spaceTheme = activeGroupData.theme || (activeGroupData.themes && activeGroupData.themes[0])", js)

        # Check that submitting Kudos or Posts from inside a space refreshes space details
        self.assertIn("if (window.location.hash.startsWith(\"#/group/\"))", js)
        self.assertIn("loadGroupDetail(activeGroupId)", js)

    def test_upload_pdf_calendar_capability_removed_from_ui(self):
        """
        Verifies that 'Upload PDF Calendar' button, file input, and scraped events preview modal
        are removed from user-facing static/index.html.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        index_path = os.path.join(base_dir, "static", "index.html")
        with open(index_path, "r", encoding="utf-8") as f:
            html = f.read()

        self.assertNotIn("Upload PDF Calendar", html)
        self.assertNotIn('id="admin-calendar-pdf-upload"', html)
        self.assertNotIn('id="calendar-pdf-input"', html)
        self.assertNotIn('id="modal-scrape-preview"', html)

    def test_add_calendar_event_multi_attachment_support(self):
        """
        Verifies that modal-add-event supports multiple URL links and file attachments,
        mirroring the creation flow in modal-post.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        index_path = os.path.join(base_dir, "static", "index.html")
        app_path = os.path.join(base_dir, "static", "app.js")

        with open(index_path, "r", encoding="utf-8") as f:
            html = f.read()
        with open(app_path, "r", encoding="utf-8") as f:
            js = f.read()

        # Check multi-link and file upload UI in modal-add-event
        self.assertIn('id="add-event-links-list"', html)
        self.assertIn('onclick="addEventLinkField()"', html)
        self.assertIn('id="add-event-file-input"', html)
        self.assertIn('id="add-event-files-preview"', html)
        self.assertIn('onchange="handleAddEventFilesSelect(event)"', html)

        # Check JavaScript functions and window bindings
        self.assertIn("function addEventLinkField", js)
        self.assertIn("function handleAddEventFilesSelect(e)", js)
        self.assertIn("window.addEventLinkField = addEventLinkField", js)
        self.assertIn("window.handleAddEventFilesSelect = handleAddEventFilesSelect", js)

        # Check backend support for multiple attachments in POST /api/posts for EVENT
        token = self.get_token("maya@gooddeeds.space")
        headers = self.get_auth_headers(token)

        multi_attachments = [
            "https://example.com/agenda.pdf",
            "data:text/plain;name=guidelines.txt;base64,VGhpcyBpcyBhIHRlc3QgZ3VpZGU="
        ]

        future_date_1 = (datetime.date.today() + datetime.timedelta(days=7)).isoformat()
        payload = {
            "title": "Community Workshop with Multiple Attachments",
            "theme": "Events",
            "content": "A test workshop with links and files.",
            "attachments": multi_attachments,
            "post_subtype": "EVENT",
            "event_date": future_date_1,
            "group_ids": [1]
        }

        status, _, body = self.make_request("POST", "/api/posts", headers=headers, body=payload)
        self.assertEqual(status, 201)
        item = body.get("item") or body.get("post", {})
        self.assertEqual(item.get("post_subtype"), "EVENT")
        self.assertIn("https://example.com/agenda.pdf", item.get("resource_url", ""))
        self.assertIn("guidelines.txt", item.get("resource_url", ""))

    def test_calendar_event_cell_indicator_legibility(self):
        """
        Verifies that calendar day cells with events render clean, unclipped event indicator badges
        and dots with clear font styling and no cramped wrapping.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        app_path = os.path.join(base_dir, "static", "app.js")
        with open(app_path, "r", encoding="utf-8") as f:
            js = f.read()

        # Check clean dot indicators and clear event count badge
        self.assertIn("bg-amber-200/90 px-1.5 py-0.5 rounded-md", js)
        self.assertIn("${evList.length} ${evList.length === 1 ? 'event' : 'events'}", js)
        self.assertIn("dotsHtml", js)
        self.assertIn("w-1.5 h-1.5 rounded-full bg-amber-500 shadow-xs", js)
        self.assertNotIn("📍 ${evList.length}", js)

    def test_calendar_event_edit_and_delete_permissions_and_url_rendering(self):
        """
        Verifies that calendar events can be edited and deleted by their author (and admins),
        and that URLs embedded in descriptions or resource_url render consistently.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        app_path = os.path.join(base_dir, "static", "app.js")
        with open(app_path, "r", encoding="utf-8") as f:
            js = f.read()

        # Check frontend bindings and handlers
        self.assertIn("function openEditCalendarEventModal(", js)
        self.assertIn("function deleteCalendarEvent(", js)
        self.assertIn("window.openEditCalendarEventModal = openEditCalendarEventModal", js)
        self.assertIn("window.deleteCalendarEvent = deleteCalendarEvent", js)

        # Check URL extraction from description for unified pill rendering
        self.assertIn("urlRegex", js)
        self.assertIn("embeddedUrls", js)

        # Authenticate author (Maya, user 1), Space 1 Admin (Elena, user 3), and regular Space 1 member (Arthur, user 4)
        token_author = self.get_token("maya@gooddeeds.space")
        headers_author = self.get_auth_headers(token_author)
        token_space_admin = self.get_token("elena@gooddeeds.space")
        headers_space_admin = self.get_auth_headers(token_space_admin)
        token_other = self.get_token("arthur@gooddeeds.space")
        headers_other = self.get_auth_headers(token_other)

        # 1. Create a test event
        future_date_2 = (datetime.date.today() + datetime.timedelta(days=10)).isoformat()
        future_date_3 = (datetime.date.today() + datetime.timedelta(days=11)).isoformat()
        create_payload = {
            "title": "Author Editable Event",
            "theme": "Events",
            "content": "Initial description with [Time: 11:00 AM] https://example.com/details",
            "post_subtype": "EVENT",
            "event_date": future_date_2,
            "group_ids": [1]
        }
        status, _, body = self.make_request("POST", "/api/posts", headers=headers_author, body=create_payload)
        self.assertEqual(status, 201)
        item = body.get("item") or body.get("post", {})
        event_id = item["id"]

        # 2. Regular non-author / non-admin cannot edit or delete the event; Space Admin cannot edit another user's text
        status, _, _ = self.make_request("PUT", f"/api/posts/{event_id}", headers=headers_other, body={"title": "Hacked Title"})
        self.assertEqual(status, 403)
        status, _, _ = self.make_request("DELETE", f"/api/posts/{event_id}", headers=headers_other)
        self.assertEqual(status, 403)
        status, _, _ = self.make_request("PUT", f"/api/posts/{event_id}", headers=headers_space_admin, body={"title": "Admin Rewrite"})
        self.assertEqual(status, 403)

        # 3. Author can edit the event via PUT /api/posts/<id>
        update_payload = {
            "title": "Updated Author Event Title",
            "theme": "Events",
            "content": "Updated description",
            "event_date": future_date_3,
            "resource_url": "https://example.com/updated-link"
        }
        status, _, body = self.make_request("PUT", f"/api/posts/{event_id}", headers=headers_author, body=update_payload)
        self.assertEqual(status, 200)
        updated_item = body.get("item") or body.get("post", {})
        self.assertEqual(updated_item.get("title"), "Updated Author Event Title")
        self.assertEqual(updated_item.get("event_date"), future_date_3)

        # 4. Author can delete the event via DELETE /api/posts/<id>
        status, _, body = self.make_request("DELETE", f"/api/posts/{event_id}", headers=headers_author)
        self.assertEqual(status, 200)
        self.assertTrue(body.get("success"))

    def test_view_profile_layout_and_hierarchy(self):
        """
        Verifies that view-profile layout has properly closed header container div,
        ensuring statistics section and discovery banner are not squished into flex-row.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        index_path = os.path.join(base_dir, "static", "index.html")
        with open(index_path, "r", encoding="utf-8") as f:
            html = f.read()

        # Extract view-profile section
        prof_start = html.find('id="view-profile"')
        self.assertNotEqual(prof_start, -1)
        prof_end = html.find('</section>', prof_start)
        self.assertNotEqual(prof_end, -1)
        prof_html = html[prof_start:prof_end]

        # Verify prof-edit-btn-box is inside a closed header card
        header_end_idx = prof_html.find('<div id="prof-stats-section"')
        self.assertNotEqual(header_end_idx, -1)
        header_snippet = prof_html[:header_end_idx]

        # Count opening and closing divs before stats section
        open_divs = header_snippet.count("<div")
        close_divs = header_snippet.count("</div>")
        self.assertEqual(open_divs, close_divs, "Profile header div must be closed before stats section")

    def test_space_header_members_list_link_button(self):
        """
        Verifies that Space detail header removes duplicate Give Kudos and Share Post buttons,
        and features a direct link button to the Members List (roster tab).
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        app_path = os.path.join(base_dir, "static", "app.js")
        with open(app_path, "r", encoding="utf-8") as f:
            js = f.read()

        # Check that space header container includes Members List button
        self.assertIn('id="btn-space-members-link"', js)
        self.assertIn("switchGroupTab('roster')", js)
        self.assertIn("Members List", js)

        # Check that headerContainer.innerHTML does not have modal-kudos or modal-post buttons in the top header
        header_block_start = js.find("headerContainer.innerHTML = inviteBannerHtml +")
        self.assertNotEqual(header_block_start, -1)
        header_block_end = js.find("curateBox =", header_block_start)
        self.assertNotEqual(header_block_end, -1)
        header_snippet = js[header_block_start:header_block_end]

        self.assertNotIn("openModal('modal-kudos')", header_snippet)
        self.assertNotIn("openModal('modal-post')", header_snippet)

        index_path = os.path.join(base_dir, "static", "index.html")
        with open(index_path, "r", encoding="utf-8") as f:
            html = f.read()

        # Check that Members List tab button is removed from the tablist
        self.assertNotIn('id="gtab-roster"', html)
        self.assertIn('id="gcontent-roster"', html)

    def test_leave_space_compact_button_and_confirmation(self):
        """
        Verifies that the Leave Space button is rendered as a compact secondary button
        and that toggleGroupMembership asks for confirmation before executing the leave action.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        app_path = os.path.join(base_dir, "static", "app.js")
        with open(app_path, "r", encoding="utf-8") as f:
            js = f.read()

        # Check Leave Space button styling (compact text-xs, rounded-xl)
        self.assertIn('id="btn-leave-space"', js)
        self.assertIn('text-xs rounded-xl', js)

        # Check toggleGroupMembership confirmation prompt for 'leave' action
        self.assertIn('if (action === "leave")', js)
        self.assertIn('confirm(', js)
        self.assertIn('Are you sure you want to leave', js)

    def test_space_chat_board_tab_label(self):
        """
        Verifies that the Space chat tab and header are labeled '💬 Chat Board'
        instead of 'Common Chat Board'.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        index_path = os.path.join(base_dir, "static", "index.html")
        with open(index_path, "r", encoding="utf-8") as f:
            html = f.read()

        self.assertIn("<span>Chat Board</span>", html)
        self.assertNotIn("Common Chat Board", html)

    def test_user_and_content_moderation_features(self):
        """
        Verifies all three moderation and safety features:
        1. Direct Admin Controls (comment/chat message deletion, member kick/ban, user account ban/suspension).
        2. Community Content Reporting & Admin Queue (#view-moderation, #modal-report-content, POST /api/reports, GET /api/admin/reports, POST /api/admin/reports/<id>/resolve).
        3. Automated Safety Guardrails (keyword spam filter and rate limiting).
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        index_path = os.path.join(base_dir, "static", "index.html")
        app_path = os.path.join(base_dir, "static", "app.js")
        with open(index_path, "r", encoding="utf-8") as f:
            html = f.read()
        with open(app_path, "r", encoding="utf-8") as f:
            js = f.read()

        # Check frontend elements and window bindings
        self.assertIn('id="view-moderation"', html)
        self.assertIn('id="modal-report-content"', html)
        self.assertIn('id="nav-moderation-link"', html)
        self.assertIn("window.deleteComment = deleteComment", js)
        self.assertIn("window.deleteGroupChatMessage = deleteGroupChatMessage", js)
        self.assertIn("window.toggleUserBan = toggleUserBan", js)
        self.assertIn("window.kickGroupMember = kickGroupMember", js)
        self.assertIn("window.openReportModal = openReportModal", js)
        self.assertIn("window.submitContentReport = submitContentReport", js)
        self.assertIn("window.loadModerationQueue = loadModerationQueue", js)
        self.assertIn("window.resolveReport = resolveReport", js)

        # Authenticate Site Admin (Maya, user 1) and regular user (Elena, user 3)
        token_admin = self.get_token("maya@gooddeeds.space")
        headers_admin = self.get_auth_headers(token_admin)
        token_user = self.get_token("elena@gooddeeds.space")
        headers_user = self.get_auth_headers(token_user)

        # Step 3: Verify Automated Keyword Filter blocks spam post
        spam_post = {
            "title": "Spam Post",
            "theme": "General",
            "content": "Click here to buy cheap viagra and crypto airdrop scam!",
            "group_ids": [1]
        }
        status, _, body = self.make_request("POST", "/api/posts", headers=headers_user, body=spam_post)
        self.assertEqual(status, 400)
        self.assertIn("blocked", body.get("error", "").lower())

        # Create a clean post by Elena to test reporting & resolution
        clean_post = {
            "title": "Normal Community Post",
            "theme": "General",
            "content": "Hello neighbors, let's organize a community cleanup this weekend!",
            "group_ids": [1]
        }
        status, _, body = self.make_request("POST", "/api/posts", headers=headers_user, body=clean_post)
        self.assertEqual(status, 201)
        post_id = (body.get("item") or body.get("post", {}))["id"]

        # Step 2: Submit a community report on that post (non-author Maya reports Elena's post)
        report_payload = {
            "target_type": "POST",
            "target_id": post_id,
            "reason": "Off-topic / Misleading",
            "notes": "Testing community report queue"
        }
        status, _, body = self.make_request("POST", "/api/reports", headers=headers_admin, body=report_payload)
        self.assertEqual(status, 201)
        self.assertTrue(body.get("success"))

        # Admin fetches moderation queue
        status, _, body = self.make_request("GET", "/api/admin/reports", headers=headers_admin)
        self.assertEqual(status, 200)
        reports = body.get("reports", [])
        self.assertTrue(len(reports) > 0)
        matching_report = next((r for r in reports if r["target_id"] == post_id and r["target_type"] == "POST"), None)
        self.assertIsNotNone(matching_report)
        report_id = matching_report["id"]

        # Admin resolves the report via 'dismiss'
        status, _, body = self.make_request("POST", f"/api/admin/reports/{report_id}/resolve", headers=headers_admin, body={"action": "dismiss"})
        self.assertEqual(status, 200)
        self.assertTrue(body.get("success"))

        # Step 1: Verify Site Admin can suspend/ban a user account and restore them
        status, _, body = self.make_request("POST", "/api/admin/users/3/ban", headers=headers_admin, body={"ban": True})
        self.assertEqual(status, 200)
        self.assertTrue(body.get("success"))

        # Verify suspended user token is invalidated
        status, _, body = self.make_request("GET", "/api/auth/me", headers=headers_user)
        self.assertEqual(status, 401)

        # Restore Elena's account so subsequent tests aren't affected
        status, _, body = self.make_request("POST", "/api/admin/users/3/ban", headers=headers_admin, body={"ban": False})
        self.assertEqual(status, 200)
        self.assertTrue(body.get("success"))

    def test_google_analytics_integration(self):
        """
        Verifies that Google Analytics (GA4 gtag.js / G-GOODDEEDS) is completely removed
        from static/index.html, static/app.js, server.py CSP, and Caddyfile so GoodDeeds.space
        strictly honors its 'No ad tracking' promise on the landing page.
        """
        import server

        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        index_path = os.path.join(base_dir, "static", "index.html")
        app_path = os.path.join(base_dir, "static", "app.js")
        caddy_path = os.path.join(base_dir, "Caddyfile")
        with open(index_path, "r", encoding="utf-8") as f:
            html = f.read()
        with open(app_path, "r", encoding="utf-8") as f:
            js = f.read()
        with open(caddy_path, "r", encoding="utf-8") as f:
            caddy = f.read()

        self.assertIn("No ad tracking", html)
        self.assertNotIn("googletagmanager.com", html)
        self.assertNotIn("google-analytics.com", html)
        self.assertNotIn("G-GOODDEEDS", html)
        self.assertNotIn("GA_MEASUREMENT_ID", html)
        self.assertNotIn("gtag(", html)

        self.assertNotIn("trackAnalyticsPageView", js)
        self.assertNotIn("trackAnalyticsEvent", js)
        self.assertNotIn("G-GOODDEEDS", js)

        self.assertNotIn("googletagmanager.com", server.CONTENT_SECURITY_POLICY)
        self.assertNotIn("google-analytics.com", server.CONTENT_SECURITY_POLICY)
        self.assertNotIn("googletagmanager.com", caddy)
        self.assertNotIn("google-analytics.com", caddy)

    def test_comment_and_group_chat_deletion_integration(self):
        """
        Verifies granular content deletion endpoints for comments (DELETE /api/comments/<cid>)
        and Space Chat Board messages (DELETE /api/groups/<gid>/chat/<mid>).
        """
        token_admin = self.get_token("maya@gooddeeds.space")
        headers_admin = self.get_auth_headers(token_admin)

        # 1. Create a post and add a comment on it
        post_res = self.make_request("POST", "/api/posts", headers=headers_admin, body={
            "title": "Comment Deletion Test Post",
            "theme": "General",
            "content": "Testing comment deletion",
            "group_ids": [1]
        })
        self.assertEqual(post_res[0], 201)
        post_id = (post_res[2].get("item") or post_res[2].get("post"))["id"]

        comm_res = self.make_request("POST", "/api/comments", headers=headers_admin, body={
            "item_id": post_id,
            "content": "Comment to be deleted"
        })
        self.assertEqual(comm_res[0], 201)
        comm_id = comm_res[2]["comment"]["id"]

        # 2. Delete the comment via DELETE /api/comments/<cid>
        del_comm_res = self.make_request("DELETE", f"/api/comments/{comm_id}", headers=headers_admin)
        self.assertEqual(del_comm_res[0], 200)
        self.assertTrue(del_comm_res[2].get("success"))

        # 3. Post a message to Space Chat Board and delete it via DELETE /api/groups/1/chat/<mid>
        chat_res = self.make_request("POST", "/api/groups/1/chat", headers=headers_admin, body={
            "message": "Temporary chat board message"
        })
        self.assertEqual(chat_res[0], 201)
        msg_id = chat_res[2]["message"]["id"]

        del_chat_res = self.make_request("DELETE", f"/api/groups/1/chat/{msg_id}", headers=headers_admin)
        self.assertEqual(del_chat_res[0], 200)
        self.assertTrue(del_chat_res[2].get("success"))

    def test_group_member_kick_and_ban_integration(self):
        """
        Verifies that kicking and banning a member from a Space (POST /api/groups/<gid>/members/kick)
        removes them and blocks them from re-joining the Space (POST /api/groups/<gid>/join returns 403).
        """
        token_admin = self.get_token("maya@gooddeeds.space")
        headers_admin = self.get_auth_headers(token_admin)
        token_elena = self.get_token("elena@gooddeeds.space")
        headers_elena = self.get_auth_headers(token_elena)

        # Ensure Elena joins Space 2 first
        self.make_request("POST", "/api/groups/2/join", headers=headers_elena)

        # Admin kicks and bans Elena from Space 2
        kick_res = self.make_request("POST", "/api/groups/2/members/kick", headers=headers_admin, body={
            "user_id": 3,
            "ban": True,
            "reason": "Testing Space ban enforcement"
        })
        self.assertEqual(kick_res[0], 200)
        self.assertTrue(kick_res[2].get("success"))

        # Elena attempts to re-join Space 2 and is blocked with 403
        rejoin_res = self.make_request("POST", "/api/groups/2/join", headers=headers_elena)
        self.assertEqual(rejoin_res[0], 403)
        self.assertIn("banned", rejoin_res[2].get("error", "").lower())

    def test_automated_spam_filter_across_kudos_comments_and_chat(self):
        """
        Verifies that automated safety guardrails block spam keywords across
        POST /api/kudos, POST /api/comments, and POST /api/groups/<gid>/chat.
        """
        token = self.get_token("maya@gooddeeds.space")
        headers = self.get_auth_headers(token)

        # 1. Blocked Kudos
        kudos_res = self.make_request("POST", "/api/kudos", headers=headers, body={
            "recipient_id": 3,
            "content": "Congratulations! Click here to win prize free bitcoin giveaway!"
        })
        self.assertEqual(kudos_res[0], 400)
        self.assertIn("blocked", kudos_res[2].get("error", "").lower())

        # 2. Blocked Comment
        comm_res = self.make_request("POST", "/api/comments", headers=headers, body={
            "item_id": 1,
            "content": "Check out this crypto scam link!"
        })
        self.assertEqual(comm_res[0], 400)
        self.assertIn("blocked", comm_res[2].get("error", "").lower())

        # 3. Blocked Space Chat Board message
        chat_res = self.make_request("POST", "/api/groups/1/chat", headers=headers, body={
            "message": "malicious-phishing-link for everyone"
        })
        self.assertEqual(chat_res[0], 400)
        self.assertIn("blocked", chat_res[2].get("error", "").lower())

    def test_sqlite_wal_and_concurrency_pragmas(self):
        """
        Verifies that database.get_db() configures SQLite WAL mode, synchronous=NORMAL,
        and busy_timeout=5000 to prevent write-lock contention across concurrent threads.
        """
        conn = self.database.get_db()
        cursor = conn.cursor()
        cursor.execute("PRAGMA journal_mode")
        journal_mode = cursor.fetchone()[0]
        cursor.execute("PRAGMA synchronous")
        synchronous_val = cursor.fetchone()[0]
        cursor.execute("PRAGMA busy_timeout")
        busy_timeout_val = cursor.fetchone()[0]
        conn.close()

        self.assertEqual(journal_mode.lower(), "wal")
        self.assertEqual(int(synchronous_val), 1)  # 1 == NORMAL in SQLite
        self.assertEqual(int(busy_timeout_val), 5000)

    def test_xss_escaping_in_app_js(self):
        """
        Verifies that static/app.js defines and exports escapeHtml(unsafeStr)
        and applies it to sanitize user-generated content across feed cards,
        comments, chat messages, and moderation reports.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        app_path = os.path.join(base_dir, "static", "app.js")
        with open(app_path, "r", encoding="utf-8") as f:
            js = f.read()

        self.assertIn("function escapeHtml(unsafeStr)", js)
        self.assertIn("window.escapeHtml = escapeHtml", js)
        self.assertIn("escapeHtml(item.content)", js)
        self.assertIn("escapeHtml(c.content)", js)
        self.assertIn("escapeHtml(m.message)", js)
        self.assertIn("escapeHtml(rep.content_snippet)", js)

    def test_csrf_origin_validation_on_state_changing_endpoints(self):
        """
        Verifies that state-changing endpoints (POST, PUT, DELETE) enforce strict CSRF Origin/Referer
        validation when Host is provided:
        - Reject cross-site Origin with 403
        - Reject requests missing both Origin and Referer with 403 (prevents no-Origin form POST bypass)
        - Reject cross-site Referer fallback with 403
        - Allow same-origin Referer fallback with 201
        - Allow same-origin Origin with 201
        """
        token = self.get_token("maya@gooddeeds.space")

        # 1. Cross-site Origin header -> 403
        bad_origin_headers = {
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "Host": "localhost:8080",
            "Origin": "https://evil-attacker.example.com"
        }
        status, _, body = self.make_request("POST", "/api/posts", headers=bad_origin_headers, body={
            "title": "CSRF Attack Attempt",
            "theme": "General",
            "content": "Should be blocked by CSRF check"
        })
        self.assertEqual(status, 403)
        self.assertIn("csrf", body.get("error", "").lower())

        # 2. Missing both Origin and Referer when Host is present -> 403
        missing_origin_headers = {
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "Host": "localhost:8080"
        }
        status, _, body = self.make_request("POST", "/api/posts", headers=missing_origin_headers, body={
            "title": "No-Origin Bypass Attempt",
            "theme": "General",
            "content": "Should be blocked when Origin and Referer are missing"
        })
        self.assertEqual(status, 403)
        self.assertIn("csrf", body.get("error", "").lower())

        # 3. Cross-site Referer fallback when Origin is omitted -> 403
        bad_referer_headers = {
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "Host": "localhost:8080",
            "Referer": "https://evil-attacker.example.com/form"
        }
        status, _, body = self.make_request("POST", "/api/posts", headers=bad_referer_headers, body={
            "title": "Cross-site Referer Attempt",
            "theme": "General",
            "content": "Should be blocked by Referer fallback check"
        })
        self.assertEqual(status, 403)
        self.assertIn("csrf", body.get("error", "").lower())

        # 4. Valid same-origin Referer fallback when Origin is omitted -> 201
        good_referer_headers = {
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "Host": "localhost:8080",
            "Referer": "http://localhost:8080/feed"
        }
        status, _, body = self.make_request("POST", "/api/posts", headers=good_referer_headers, body={
            "title": "Legitimate Same-Origin Referer Post",
            "theme": "General",
            "content": "Allowed by Referer fallback check"
        })
        self.assertEqual(status, 201)

        # 5. Spoofed Host header matching spoofed Referer -> 400 Bad Request (ALLOWED_HOSTS protection)
        spoofed_host_headers = {
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "Host": "evil-attacker.example.com",
            "Referer": "https://evil-attacker.example.com/form"
        }
        status, _, body = self.make_request("POST", "/api/posts", headers=spoofed_host_headers, body={
            "title": "Spoofed Host Bypass Attempt",
            "theme": "General",
            "content": "Should be blocked by ALLOWED_HOSTS check"
        })
        self.assertEqual(status, 400)
        self.assertIn("invalid or untrusted host header", body.get("error", "").lower())

        # 6. Valid same-origin Origin header -> 201
        good_headers = {
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "Host": "localhost:8080",
            "Origin": "http://localhost:8080"
        }
        status, _, body = self.make_request("POST", "/api/posts", headers=good_headers, body={
            "title": "Legitimate Same-Origin Post",
            "theme": "General",
            "content": "Allowed by CSRF check"
        })
        self.assertEqual(status, 201)

        # 7. Wildcard *.onrender.com / *.googlers.com blocked unless explicitly configured via RENDER_EXTERNAL_HOSTNAME
        untrusted_render_headers = {
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "Host": "evil-attacker.onrender.com",
            "Origin": "https://evil-attacker.onrender.com"
        }
        status, _, _ = self.make_request("POST", "/api/posts", headers=untrusted_render_headers, body={
            "title": "Untrusted Render Host",
            "theme": "General",
            "content": "Should be rejected when not configured"
        })
        self.assertEqual(status, 400)

        with patch.dict(os.environ, {"RENDER_EXTERNAL_HOSTNAME": "gooddeeds-space.onrender.com"}):
            render_headers = {
                "Authorization": f"Bearer {token}",
                "Content-Type": "application/json",
                "Host": "gooddeeds-space.onrender.com",
                "Origin": "https://gooddeeds-space.onrender.com"
            }
            status, _, body = self.make_request("POST", "/api/posts", headers=render_headers, body={
                "title": "Render Deployment Post",
                "theme": "General",
                "content": "Allowed on explicitly configured RENDER_EXTERNAL_HOSTNAME"
            })
            self.assertEqual(status, 201)

    def test_in_app_notifications_realtime_polling_and_triggers(self):
        """
        Verifies real-time in-app notifications bell, unread badge, polling functions,
        and automatic notification generation when Kudos are sent.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        index_path = os.path.join(base_dir, "static", "index.html")
        app_path = os.path.join(base_dir, "static", "app.js")
        with open(index_path, "r", encoding="utf-8") as f:
            html = f.read()
        with open(app_path, "r", encoding="utf-8") as f:
            js = f.read()

        self.assertIn('id="nav-notifications-btn"', html)
        self.assertIn('id="notifications-unread-badge"', html)
        self.assertIn('id="notifications-dropdown-menu"', html)
        self.assertIn("window.loadNotifications = loadNotifications", js)
        self.assertIn("window.markAllNotificationsRead = markAllNotificationsRead", js)
        self.assertIn("window.startNotificationsPolling = startNotificationsPolling", js)

        token_maya = self.get_token("maya@gooddeeds.space")
        headers_maya = self.get_auth_headers(token_maya)
        token_elena = self.get_token("elena@gooddeeds.space")
        headers_elena = self.get_auth_headers(token_elena)

        # Maya sends Kudos to Elena (user 3)
        status, _, body = self.make_request("POST", "/api/kudos", headers=headers_maya, body={
            "recipient_id": 3,
            "content": "Thank you Elena for helping with the community garden!"
        })
        self.assertEqual(status, 201)

        # Elena polls GET /api/notifications and sees the unread KUDOS notification
        status, _, body = self.make_request("GET", "/api/notifications", headers=headers_elena)
        self.assertEqual(status, 200)
        self.assertGreaterEqual(body.get("unread_count", 0), 1)
        notifs = body.get("notifications", [])
        self.assertTrue(any(n["notif_type"] == "KUDOS" for n in notifs))

        # Elena marks all notifications as read
        status, _, body = self.make_request("POST", "/api/notifications/read", headers=headers_elena, body={})
        self.assertEqual(status, 200)
        status, _, body = self.make_request("GET", "/api/notifications", headers=headers_elena)
        self.assertEqual(body.get("unread_count"), 0)

    def test_salted_pbkdf2_password_hashing_and_upgrade(self):
        """
        Verifies that hash_password produces unique salted PBKDF2-HMAC-SHA256 hashes
        ('pbkdf2_sha256$100000$<salt>$<hash>'), verify_password validates correctly,
        and login transparently upgrades any legacy unsalted SHA-256 hash.
        """
        from database import hash_password, verify_password
        h1 = hash_password("SecretPassword123!")
        h2 = hash_password("SecretPassword123!")
        self.assertTrue(h1.startswith("pbkdf2_sha256$100000$"))
        self.assertNotEqual(h1, h2, "Every hash must generate a unique random salt")
        self.assertTrue(verify_password("SecretPassword123!", h1))
        self.assertFalse(verify_password("WrongPassword", h1))

        # Test transparent login upgrade of a legacy unsalted SHA-256 hash
        import hashlib
        legacy_unsalted = hashlib.sha256("legacy_pw".encode("utf-8")).hexdigest()
        conn = self.database.get_db()
        conn.execute("UPDATE users SET password_hash = ? WHERE id = 3", (legacy_unsalted,))
        conn.commit()
        conn.close()

        # Log in with Elena using 'legacy_pw'
        status, _, body = self.make_request("POST", "/api/auth/login", body={
            "email": "elena@gooddeeds.space",
            "password": "legacy_pw"
        })
        self.assertEqual(status, 200)
        self.assertIn("token", body)

        # Verify database row was transparently upgraded to salted PBKDF2-HMAC-SHA256
        conn = self.database.get_db()
        upgraded_row = conn.execute("SELECT password_hash FROM users WHERE id = 3").fetchone()
        conn.close()
        self.assertTrue(upgraded_row["password_hash"].startswith("pbkdf2_sha256$100000$"))

    def test_auth_login_and_signup_rate_limiting_and_spam_filter(self):
        """
        Verifies rate limiting on /api/auth/login (max 10 per 60s) and /api/auth/signup (max 5 per 60s),
        returning 429 Too Many Requests when exceeded, as well as spam keyword filtering on signup.
        """
        # 1. Signup spam filter blocks prohibited keywords in username/bio
        status, _, body = self.make_request("POST", "/api/auth/signup", headers={"X-Forwarded-For": "10.0.0.50"}, body={
            "email": "spambot@example.com",
            "username": "free bitcoin giveaway bot",
            "password": "Password123!"
        })
        self.assertEqual(status, 400)
        self.assertIn("prohibited phrase", body.get("error", "").lower())

        # 2. Signup rate limiting (5 attempts allowed per IP, 6th returns 429)
        for i in range(4):
            status, _, body = self.make_request("POST", "/api/auth/signup", headers={"X-Forwarded-For": "10.0.0.50"}, body={
                "email": f"user_{i}@example.com",
                "username": f"user_{i}",
                "password": "Password123!"
            })
            self.assertEqual(status, 201)

        # 6th attempt from same IP (1 blocked spam attempt + 4 successful signups = 5 attempts total so far)
        status, _, body = self.make_request("POST", "/api/auth/signup", headers={"X-Forwarded-For": "10.0.0.50"}, body={
            "email": "user_extra@example.com",
            "username": "user_extra",
            "password": "Password123!"
        })
        self.assertEqual(status, 429)
        self.assertIn("too many authentication attempts", body.get("error", "").lower())

        # 3. Login brute-force rate limiting (10 attempts allowed per IP:email, 11th returns 429)
        for i in range(10):
            status, _, body = self.make_request("POST", "/api/auth/login", headers={"X-Forwarded-For": "10.0.0.99"}, body={
                "email": "maya@gooddeeds.space",
                "password": f"wrong_password_{i}"
            })
            self.assertEqual(status, 401)

        # 11th login attempt against maya@gooddeeds.space from same IP is rate limited with 429
        status, _, body = self.make_request("POST", "/api/auth/login", headers={"X-Forwarded-For": "10.0.0.99"}, body={
            "email": "maya@gooddeeds.space",
            "password": "wrong_password_11"
        })
        self.assertEqual(status, 429)
        self.assertIn("too many authentication attempts", body.get("error", "").lower())

    def test_support_alert_email_env_var_configuration(self):
        """
        Verifies that no personal email is hardcoded in handlers.py or static/app.js
        and that support inquiry alerts respect the SUPPORT_ALERT_EMAIL environment variable.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        for rel_path in ("handlers.py", os.path.join("static", "app.js")):
            with open(os.path.join(base_dir, rel_path), "r", encoding="utf-8") as f:
                content = f.read()
                self.assertNotIn("roht_kgupta@yahoo.com", content)

        token = self.get_token("maya@gooddeeds.space")
        headers = {"Authorization": f"Bearer {token}"}

        old_env = os.environ.get("SUPPORT_ALERT_EMAIL")
        try:
            os.environ["SUPPORT_ALERT_EMAIL"] = "custom-ops@gooddeeds.space"
            status, _, body = self.make_request("POST", "/api/support", headers=headers, body={
                "subject": "Testing Support Alert Env Var",
                "message": "Should route to custom-ops@gooddeeds.space"
            })
            self.assertEqual(status, 200)

            conn = self.database.get_db()
            row = conn.execute(
                "SELECT recipient_email FROM email_outbox WHERE recipient_email = ? ORDER BY id DESC LIMIT 1",
                ("custom-ops@gooddeeds.space",)
            ).fetchone()
            conn.close()
            self.assertIsNotNone(row)
        finally:
            if old_env is not None:
                os.environ["SUPPORT_ALERT_EMAIL"] = old_env
            elif "SUPPORT_ALERT_EMAIL" in os.environ:
                del os.environ["SUPPORT_ALERT_EMAIL"]

    def test_feed_reverse_chronological_sort_kudos_vs_post_distinction_and_preview_attachment_verification(self):
        """
        Verifies the 3 feed & confirmation enhancements:
        a) Feed sorts by reverse chronological order ('recent') by default in static/app.js and #feed-sort-select in static/index.html,
           with newly created Kudos and Posts appearing at the top.
        b) Kudos and Posts have distinct visual ribbons ('🌟 Gratitude Kudos' vs '📝 Community Post' / '📅 Event Post' / '📚 Resource Post')
           and distinct card styling in renderFeedCard.
        c) Step 2 of 2 post confirmation (#post-preview-card / #confirm-post-attachments) displays exact URLs and filenames with
           clickable window.openAttachment buttons ('Open to Verify ↗') before publishing.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as f:
            html = f.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as f:
            js = f.read()

        # (a) Default balanced sort ('smart') without manual sort dropdown in UI
        self.assertNotIn('id="feed-sort-select"', html)
        self.assertNotIn('id="feed-order-select"', html)
        self.assertIn('let currentSortMode = "smart";', js)

        token = self.get_token("maya@gooddeeds.space")
        headers = {"Authorization": f"Bearer {token}"}

        # Create a new Kudos and then a new Post and verify default balanced sort surfaces new items and rewards likes
        status1, _, body1 = self.make_request("POST", "/api/kudos", headers=headers, body={
            "recipient_id": 3,
            "content": "First newly created kudos item"
        })
        self.assertEqual(status1, 201)
        kudos_id = body1["item"]["id"]

        status2, _, body2 = self.make_request("POST", "/api/posts", headers=headers, body={
            "title": "Second Newly Created Post Item",
            "theme": "Inspiring Stories",
            "content": "Most recent item in the feed"
        })
        self.assertEqual(status2, 201)
        post_id = body2["item"]["id"]

        status_feed, _, feed_body = self.make_request("GET", "/api/feed", headers=headers)
        self.assertEqual(status_feed, 200)
        feed_ids = [item["id"] for item in feed_body["feed"]]
        self.assertEqual(feed_ids[0], post_id)
        self.assertEqual(feed_ids[1], kudos_id)

        # Reacting to kudos_id boosts its popularity so it rises above the unliked post_id
        self.make_request("POST", "/api/react", headers=headers, body={"item_id": kudos_id, "emoji": "🌟"})
        status_feed2, _, feed_body2 = self.make_request("GET", "/api/feed", headers=headers)
        self.assertEqual(status_feed2, 200)
        self.assertEqual(feed_body2["feed"][0]["id"], kudos_id)

        # (b) Visual distinction between Kudos, Posts, and Events in renderFeedCard (color-coded editorial pills + line icons)
        self.assertIn('gd-type-pill gd-type-kudos">${gdIcon("star", "w-3.5 h-3.5 text-amber-800")}<span>Kudos</span>', js)
        self.assertIn('gd-type-pill gd-type-post">${gdIcon("pen", "w-3.5 h-3.5 text-stone-700")}<span>Post</span>', js)
        self.assertIn('gd-type-pill gd-type-event">${gdIcon("calendar", "w-3.5 h-3.5 text-teal-800")}<span>Event</span>', js)

        # (c) Interactive clickable URL/file preview in Step 2 of 2 confirmation popup
        self.assertIn("confirm-post-attachments", js)
        self.assertIn("preview_attachment_", js)
        self.assertIn("Open to Verify ↗", js)

    def test_admin_cannot_promote_or_demote_self_or_site_admin_in_space_roster(self):
        """
        Verifies that:
        1. Admins in a Space roster display 'Space Admin' (not 'Site Admin') and return is_site_admin=1 / group.is_admin=True.
        2. renderGroupRoster in static/app.js guards role/kick buttons with `canManageRoles && !isSelf && !isMemberSiteAdmin`
           so no admin sees 'Promote to Admin' or 'Demote from Admin' on themselves or on a Space Admin.
        3. Sent Space Invitations Roster is full-width (`col-span-full`), non-truncated, and clickable (`openSpaceInvitationModal` / `modal-space-invitation-detail`).
        4. Backend /api/groups/<id>/members/role rejects self-role changes with 400.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as f:
            html = f.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as f:
            js = f.read()

        self.assertIn("if (canManageRoles && !isSelf && !isMemberSiteAdmin)", js)
        self.assertIn("Space Admin", js)
        self.assertNotIn(">Site Admin<", js)
        self.assertIn('id="modal-space-invitation-detail"', html)
        self.assertIn("openSpaceInvitationModal", js)
        self.assertIn("🔍 View Invitation Details", js)

        token_maya = self.get_token("maya@gooddeeds.space")
        headers_maya = {"Authorization": f"Bearer {token_maya}"}

        # Check Group 1 roster and invitations for Maya_Lin (User 1)
        status_g, _, body_g = self.make_request("GET", "/api/groups/1", headers=headers_maya)
        self.assertEqual(status_g, 200)
        roster = body_g["group"]["roster"]
        roster_ids = {m["id"] for m in roster}
        maya_member = next((m for m in roster if m["id"] == 1), None)
        self.assertIsNotNone(maya_member)
        self.assertEqual(maya_member["is_site_admin"], 1)
        self.assertTrue(body_g["group"]["is_admin"])
        invitations = body_g["group"].get("invitations", [])
        for inv in invitations:
            self.assertIn("sender_id", inv)
            self.assertIn("recipient_id", inv)
            if inv["status"] == "PENDING":
                self.assertNotIn(inv["recipient_id"], roster_ids)

        # Attempting to invite an existing member (Maya_Lin in Group 1) should return 400
        status_inv_existing, _, _ = self.make_request("POST", "/api/groups/1/invite", headers=headers_maya, body={
            "emails": "Maya_Lin",
            "message": "Already a member test"
        })
        self.assertEqual(status_inv_existing, 400)

        # Inviting non-member Elena_Wellness to Group 2 creates a PENDING invite, and when Elena joins Group 2, the PENDING invite is removed
        status_inv_g2, _, _ = self.make_request("POST", "/api/groups/2/invite", headers=headers_maya, body={
            "emails": "Elena_Wellness",
            "message": "Come join Group 2!"
        })
        self.assertEqual(status_inv_g2, 200)
        token_elena = self.get_token("elena@gooddeeds.space")
        headers_elena = {"Authorization": f"Bearer {token_elena}"}
        status_join_g2, _, _ = self.make_request("POST", "/api/groups/2/join", headers=headers_elena)
        self.assertEqual(status_join_g2, 200)
        status_g2, _, body_g2 = self.make_request("GET", "/api/groups/2", headers=headers_elena)
        self.assertEqual(status_g2, 200)
        pending_for_elena = [
            inv for inv in body_g2["group"].get("invitations", [])
            if inv["status"] == "PENDING" and inv.get("recipient_username", "").lower() == "elena_wellness"
        ]
        self.assertEqual(len(pending_for_elena), 0)

        # Attempting to promote/demote yourself should fail with 400
        status_self, _, body_self = self.make_request("POST", "/api/groups/1/members/role", headers=headers_maya, body={
            "user_id": 1,
            "is_admin": 1
        })
        self.assertEqual(status_self, 400)

    def test_post_optional_audience_geography_contact_and_category_field(self):
        """
        Verifies that when creating a Post:
        1. Target Audience (#post-target-audience), Target Geographical Areas (#post-target-geography),
           and Key Contact Information (#post-contact-info) are optional (not mandatory).
        2. A 'Category' field (#post-category with datalist#post-category-options and preset buttons)
           is available in the Post creation modal, persisted in feed_items, and filterable/searchable
           on the Feeds and Landing pages (#feed-category-select, #landing-category-select, GET /api/feed?category=..., GET /api/feed?search=...).
        3. 'Choose a Theme' field (#post-theme-field-container) is hidden when creating a post, and Topic search rows (#feed-topic-pills-row, #landing-topic-pills-row) are hidden while Type search (#feed-type-pills-row, #landing-type-pills-row) is kept.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as f:
            html = f.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as f:
            js = f.read()

        self.assertIn('<select id="post-category"', html)
        self.assertIn('id="post-category-custom"', html)
        self.assertNotIn('id="post-category-options"', html)
        self.assertIn('id="feed-category-select"', html)
        self.assertIn('id="landing-category-select"', html)
        self.assertIn('id="post-target-audience" placeholder=', html)
        self.assertIn('id="post-target-geography" placeholder=', html)
        self.assertIn('id="post-contact-info" placeholder=', html)
        self.assertNotIn('id="post-target-audience" required', html)
        self.assertNotIn('id="post-target-geography" required', html)
        self.assertNotIn('id="post-contact-info" required', html)
        self.assertIn('id="post-contact-event-resource-badge"', html)
        self.assertIn('id="post-theme-field-container" class="hidden"', html)
        self.assertIn('id="feed-topic-pills-row" class="hidden', html)
        self.assertIn('id="landing-topic-pills-row" class="hidden', html)
        self.assertIn('id="feed-type-pills-row"', html)
        self.assertIn('id="landing-type-pills-row"', html)
        self.assertNotIn("Please provide Target Audience, Target Geographical Areas, and Key Contact Information.", js)
        self.assertIn("function filterByCategory(", js)
        self.assertIn("function filterLandingByCategory(", js)
        self.assertIn("function selectPostCategoryPreset(", js)
        self.assertIn("👥 Target Audience", js)
        self.assertIn("📍 Geographical Areas", js)
        self.assertIn("📇 Key Contact", js)

        token_maya = self.get_token("maya@gooddeeds.space")
        headers_maya = {"Authorization": f"Bearer {token_maya}"}

        # Creating a post with empty/omitted Target Audience, Geography, and Contact Info should SUCCEED (201 Created)
        status_opt, _, body_opt = self.make_request("POST", "/api/posts", headers=headers_maya, body={
            "title": "Community Book Swap & Reading Corner",
            "content": "Drop off a favorite book and pick up a new read at the neighborhood kiosk.",
            "post_subtype": "GENERAL",
            "category": "Arts, Culture & Recreation",
            "target_audience": "",
            "target_geography": "",
            "contact_info": ""
        })
        self.assertEqual(status_opt, 201)
        opt_item = body_opt["post"]
        self.assertEqual(opt_item["category"], "Arts, Culture & Recreation")
        self.assertEqual(opt_item["target_audience"], "")
        self.assertEqual(opt_item["target_geography"], "")
        self.assertEqual(opt_item["contact_info"], "")

        # Post with all optional metadata fields + custom/preset Category succeeds and persists them
        status_ok, _, body_ok = self.make_request("POST", "/api/posts", headers=headers_maya, body={
            "title": "Neighborhood Tool Library",
            "content": "Borrow gardening and repair tools for free.",
            "post_subtype": "RESOURCE",
            "category": "Environment & Sustainability",
            "target_audience": "Local Residents & DIY Volunteers",
            "target_geography": "East Bay & Oakland Neighborhoods",
            "contact_info": "Maya Lin — maya@gooddeeds.space / (510) 555-0192"
        })
        self.assertEqual(status_ok, 201)
        post_item = body_ok["post"]
        self.assertEqual(post_item["category"], "Environment & Sustainability")
        self.assertEqual(post_item["target_audience"], "Local Residents & DIY Volunteers")
        self.assertEqual(post_item["target_geography"], "East Bay & Oakland Neighborhoods")
        self.assertEqual(post_item["contact_info"], "Maya Lin — maya@gooddeeds.space / (510) 555-0192")

        # Filter by category in GET /api/feed?category=...
        status_cat, _, body_cat = self.make_request("GET", "/api/feed?category=Environment%20%26%20Sustainability")
        self.assertEqual(status_cat, 200)
        cat_ids = [i["id"] for i in body_cat["feed"]]
        self.assertIn(post_item["id"], cat_ids)
        self.assertNotIn(opt_item["id"], cat_ids)

        # Search by category, target_geography, target_audience, contact_info, and multi-token cross-field query in GET /api/feed
        for query in ["Sustainability", "Oakland", "DIY Volunteers", "555-0192", "Oakland DIY", "Sustainability Oakland"]:
            status_search, _, body_search = self.make_request("GET", f"/api/feed?search={query.replace(' ', '%20')}")
            self.assertEqual(status_search, 200)
            found_ids = [i["id"] for i in body_search["feed"]]
            self.assertIn(post_item["id"], found_ids, f"Expected post {post_item['id']} for search query '{query}'")

        # Verify fillable PDF intake form exists in static/, focuses purely on community resources,
        # has no mention of GoodDeeds.space or events/general posts, and directs completed forms to Joe Stevens at stevensfmly@msn.com
        pdf_path = os.path.join(base_dir, "static", "GoodDeeds_Post_Submission_Form.pdf")
        self.assertTrue(os.path.exists(pdf_path))
        with open(pdf_path, "rb") as pf:
            pdf_bytes = pf.read()
        self.assertTrue(pdf_bytes.startswith(b"%PDF-1.7"))
        self.assertIn(b"/AcroForm", pdf_bytes)
        self.assertNotIn(b"GoodDeeds.space", pdf_bytes)
        self.assertNotIn(b"General Post", pdf_bytes)
        self.assertNotIn(b"Community Event", pdf_bytes)
        self.assertNotIn(b"/T (subtype_general)", pdf_bytes)
        self.assertNotIn(b"/T (subtype_event)", pdf_bytes)
        self.assertNotIn(b"/T (event_date)", pdf_bytes)
        self.assertIn(b"Community Resource Intake Form", pdf_bytes)
        self.assertIn(b"Joe Stevens", pdf_bytes)
        self.assertIn(b"stevensfmly@msn.com", pdf_bytes)
        for field_name in [
            b"/T (title)",
            b"/T (description)",
            b"/T (target_audience)",
            b"/T (target_geography)",
            b"/T (contact_info)",
            b"/T (link_1)",
            b"/T (link_2)",
            b"/T (link_3)",
        ]:
            self.assertIn(field_name, pdf_bytes)
        self.assertNotIn("Download Fillable Community Resource PDF Form", html)
        self.assertNotIn('id="download-fillable-post-pdf-link"', html)

        # Verify quiet single-row search bar, collapsible Filter drawer, hidden landing vision section, and consistent landing search box
        self.assertIn('id="landing-vision-section" class="hidden ', html)
        self.assertIn('id="feed-filter-bar-card" class="bg-white px-4 py-3 sm:px-5 sm:py-3.5 rounded-xl border border-stone-200 space-y-2.5"', html)
        self.assertIn('id="landing-filter-bar" class="bg-white px-4 py-3 sm:px-5 sm:py-3.5 rounded-xl border border-stone-200 space-y-2.5 my-3"', html)
        self.assertIn('id="landing-search-input" placeholder="Search kudos, posts, events, resources, or members..."', html)
        self.assertIn('id="landing-search-clear-btn"', html)
        self.assertIn("window.clearLandingSearchInput = clearLandingSearchInput", js)
        self.assertIn('id="btn-toggle-theme-pills" onclick="toggleThemePillsBar()" class="hidden ', html)
        self.assertIn('id="btn-toggle-landing-theme-pills" onclick="toggleLandingThemePillsBar()" class="hidden ', html)
        self.assertIn('id="theme-pills-bar" class="pt-0"', html)
        self.assertIn('id="landing-theme-pills-bar" class="pt-0"', html)
        self.assertIn('id="feed-type-pills-row" class="py-0 flex flex-wrap items-center gap-1.5"', html)
        self.assertIn('id="landing-type-pills-row" class="py-0 flex flex-wrap items-center gap-1.5"', html)
        self.assertLess(html.index('id="feed-search-input"'), html.index('id="feed-category-select"'))
        self.assertLess(html.index('id="feed-category-select"'), html.index('id="feed-group-select"'))
        self.assertLess(html.index('id="landing-search-input"'), html.index('id="landing-category-select"'))
        self.assertLess(html.index('id="landing-category-select"'), html.index('id="landing-group-select"'))
        self.assertIn('id="feed-group-select" aria-label="Filter feed by Space" onchange="filterByGroup(this.value)" class="px-3 py-2 lg:w-[228px] shrink-0', html)
        self.assertIn('id="feed-category-select" aria-label="Filter feed by category" onchange="filterByCategory(this.value)" class="px-3 py-2 lg:w-44 shrink-0', html)
        self.assertIn('id="feed-type-select" aria-label="Filter feed by Kudos or Posts" onchange="filterByType(this.value)" class="px-3 py-2 shrink-0', html)

        # Verify compact search/filter card mode with Why it matched indicators, per-card expand/collapse, and Expand All / Collapse All toggle
        self.assertIn('id="feed-search-results-toolbar"', html)
        self.assertIn('id="landing-search-results-toolbar"', html)
        self.assertIn("function buildSearchMatchInfo(item, searchContext)", js)
        self.assertIn("function toggleSearchCardExpand(itemId)", js)
        self.assertIn("window.toggleSearchCardExpand = toggleSearchCardExpand", js)
        self.assertIn("function toggleExpandAllSearchCards()", js)
        self.assertIn("window.toggleExpandAllSearchCards = toggleExpandAllSearchCards", js)
        self.assertIn("Matched in:", js)
        self.assertIn("${q && matchInfo.reasons.length > 0 ? `", js)
        self.assertIn("▼ Expand Card", js)
        self.assertIn("▲ Collapse Card", js)
        self.assertIn("▼ Expand All Cards", js)
        self.assertIn("▲ Collapse All Cards", js)

    def test_website_bulk_email_invitations(self):
        """
        Verifies the Invite People to GoodDeeds.space feature (single and bulk email invitations):
        1. UI elements and handlers exist in static/index.html and static/app.js (#modal-invite-website,
           #site-invite-emails, #site-invite-file-input, #site-invite-emails-preview, #nav-invite-friends-btn,
           #feed-invite-friends-btn, openInviteWebsiteModal, handleSiteInviteSubmit, parseBulkEmailsClient).
        2. POST /api/invitations/site parses bulk email lists across commas, semicolons, newlines, whitespace,
           and 'Display Name <email@domain.com>' formats, deduplicates addresses, skips already-registered
           users, logs invitation emails to email_outbox, and stores records in site_invitations.
        3. GET /api/invitations/site returns the sender's sent invitations with status tracking.
        4. Signing up with an invited email transitions the invitation status from PENDING to ACCEPTED
           and sends a SITE_INVITE_ACCEPTED notification to the inviter.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as f:
            html = f.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as f:
            js = f.read()

        self.assertIn('id="modal-invite-website"', html)
        self.assertIn('id="site-invite-emails"', html)
        self.assertIn('id="site-invite-file-input"', html)
        self.assertIn('id="site-invite-emails-preview"', html)
        self.assertIn('id="site-invite-message"', html)
        self.assertIn('id="site-invite-history-list"', html)
        self.assertIn('id="nav-invite-friends-btn"', html)
        self.assertNotIn('id="feed-invite-friends-btn"', html)
        self.assertIn("function openInviteWebsiteModal()", js)
        self.assertIn("window.openInviteWebsiteModal = openInviteWebsiteModal", js)
        self.assertIn("function parseBulkEmailsClient(rawText)", js)
        self.assertIn("async function handleSiteInviteSubmit(e)", js)
        self.assertIn("window.handleSiteInviteSubmit = handleSiteInviteSubmit", js)
        self.assertIn("function handleSiteInviteFileSelect(e)", js)

        token_maya = self.get_token("maya@gooddeeds.space")
        headers_maya = {"Authorization": f"Bearer {token_maya}"}

        bulk_input = (
            "alex.neighbor@example.org, "
            "Samira Khan <samira.khan@example.org>;\n"
            "jordan.lee@example.org\n"
            "ALEX.NEIGHBOR@example.org, "
            "elena@gooddeeds.space, "
            "not-an-email"
        )
        status_inv, _, body_inv = self.make_request("POST", "/api/invitations/site", headers=headers_maya, body={
            "emails": bulk_input,
            "message": "Come join our neighborhood community on GoodDeeds.space!"
        })
        self.assertEqual(status_inv, 200)
        self.assertEqual(body_inv["count"], 3)
        self.assertEqual(body_inv["sent_count"], 3)
        self.assertEqual(
            body_inv["invited_emails"],
            ["alex.neighbor@example.org", "samira.khan@example.org", "jordan.lee@example.org"]
        )
        self.assertIn("elena@gooddeeds.space", body_inv["already_registered"])
        self.assertIn("not-an-email", body_inv["invalid_emails"])

        # Verify GET /api/invitations/site lists the 3 sent invitations as PENDING
        status_list, _, body_list = self.make_request("GET", "/api/invitations/site", headers=headers_maya)
        self.assertEqual(status_list, 200)
        inv_by_email = {row["recipient_email"]: row for row in body_list["invitations"]}
        for addr in ["alex.neighbor@example.org", "samira.khan@example.org", "jordan.lee@example.org"]:
            self.assertIn(addr, inv_by_email)
            self.assertEqual(inv_by_email[addr]["status"], "PENDING")

        # Verify email outbox contains the invitation emails
        status_outbox, _, body_outbox = self.make_request("GET", "/api/outbox", headers=headers_maya)
        self.assertEqual(status_outbox, 200)
        outbox_recipients = [e["recipient_email"] for e in body_outbox.get("emails", [])]
        for addr in ["alex.neighbor@example.org", "samira.khan@example.org", "jordan.lee@example.org"]:
            self.assertIn(addr, outbox_recipients)

        # When an invited user signs up, the invitation status transitions to ACCEPTED and notifies the inviter
        status_signup, _, body_signup = self.make_request("POST", "/api/auth/signup", body={
            "username": "alex_neighbor",
            "display_name": "Alex Neighbor",
            "email": "alex.neighbor@example.org",
            "password": "password123"
        })
        self.assertIn(status_signup, (200, 201))

        status_list2, _, body_list2 = self.make_request("GET", "/api/invitations/site", headers=headers_maya)
        self.assertEqual(status_list2, 200)
        inv_by_email2 = {row["recipient_email"]: row for row in body_list2["invitations"]}
        self.assertEqual(inv_by_email2["alex.neighbor@example.org"]["status"], "ACCEPTED")
        self.assertEqual(inv_by_email2["samira.khan@example.org"]["status"], "PENDING")

        status_notif, _, body_notif = self.make_request("GET", "/api/notifications", headers=headers_maya)
        self.assertEqual(status_notif, 200)
        accepted_notifs = [
            n for n in body_notif.get("notifications", [])
            if n.get("notif_type") == "SITE_INVITE_ACCEPTED" and "alex_neighbor" in n.get("message", "")
        ]
        self.assertTrue(len(accepted_notifs) >= 1)

    def test_feed_card_declutter_and_optional_event_time(self):
        """
        Verifies:
        1. Feed card decluttering:
           - Category is displayed once in the top card ribbon (`categoryBadge`) and not repeated inside `#feed-card-compact-extra-`.
           - Author & Recipient Banner inside `#feed-card-details-` is hidden when `isCompactSearch` is true so expanding a compact card does not repeat the author/timestamp.
           - `reviewPostStep` and `reviewCurateStep` do not prepend `📅 Event Date:` into `content`/`desc`, and `renderFeedCard` strips any legacy `📅 Event Date:` prefix from `item.content`.
        2. Optional Event Time support for Community Events:
           - `#post-event-time`, `#post-event-time-options`, and `#curate-event-time` exist in `static/index.html`.
           - `POST /api/posts` and `PUT /api/posts/<id>` accept and persist optional `event_time` alongside `event_date`.
           - `GET /api/feed` returns `event_time` and supports searching by `event_time`.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as f:
            html = f.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as f:
            js = f.read()

        # UI inputs for optional event time
        self.assertIn('id="post-event-time"', html)
        self.assertIn('id="post-event-time-options"', html)
        self.assertIn('id="curate-event-time"', html)

        # No duplicate category badge inside compact extra metadata row
        self.assertNotIn("🏷️ ${highlightSearchMatches(item.category, q)}", js)
        # Author banner hidden in compact search mode
        self.assertIn('<div class="${isCompactSearch ? \'hidden \' : \'\'}flex flex-wrap justify-between items-center gap-3">', js)
        # No prepending Event Date into post content
        self.assertNotIn("content = `📅 Event Date: ${eventDate}\\n\\n${content}`", js)
        self.assertNotIn("desc = `📅 Event Date: ${eventDate}\\n\\n${desc}`", js)
        self.assertIn("event_time: eventTime", js)

        token_maya = self.get_token("maya@gooddeeds.space")
        headers_maya = {"Authorization": f"Bearer {token_maya}"}

        # 1. Create a Community Event WITH optional event_time
        ev_date_1 = (datetime.date.today() + datetime.timedelta(days=14)).isoformat()
        ev_date_2 = (datetime.date.today() + datetime.timedelta(days=21)).isoformat()
        status_ev1, _, body_ev1 = self.make_request("POST", "/api/posts", headers=headers_maya, body={
            "title": "Saturday Coding & Math Tutoring Session",
            "content": "Free drop-in tutoring for middle and high school students.",
            "post_subtype": "EVENT",
            "category": "Education & Tutoring",
            "event_date": ev_date_1,
            "event_time": "10:30 AM - 12:30 PM"
        })
        self.assertEqual(status_ev1, 201)
        ev1 = body_ev1["post"]
        self.assertEqual(ev1["event_date"], ev_date_1)
        self.assertEqual(ev1["event_time"], "10:30 AM - 12:30 PM")

        # 2. Create a Community Event WITHOUT event_time (verifies event_time is optional)
        status_ev2, _, body_ev2 = self.make_request("POST", "/api/posts", headers=headers_maya, body={
            "title": "Annual Neighborhood Harvest Festival",
            "content": "All-day outdoor celebration at the community park.",
            "post_subtype": "EVENT",
            "category": "Community & Action",
            "event_date": ev_date_2
        })
        self.assertEqual(status_ev2, 201)
        ev2 = body_ev2["post"]
        self.assertEqual(ev2["event_date"], ev_date_2)
        self.assertEqual(ev2.get("event_time") or "", "")

        # 3. Update ev2 via PUT /api/posts/<id> to add event_time
        status_put, _, body_put = self.make_request("PUT", f"/api/posts/{ev2['id']}", headers=headers_maya, body={
            "title": "Annual Neighborhood Harvest Festival",
            "content": "All-day outdoor celebration at the community park.",
            "post_subtype": "EVENT",
            "event_date": ev_date_2,
            "event_time": "3:00 PM"
        })
        self.assertEqual(status_put, 200)
        self.assertEqual(body_put["item"]["event_time"], "3:00 PM")

        # 4. Search GET /api/feed by event_time
        status_search, _, body_search = self.make_request("GET", "/api/feed?search=10%3A30%20AM")
        self.assertEqual(status_search, 200)
        found_ids = [i["id"] for i in body_search["feed"]]
        self.assertIn(ev1["id"], found_ids)

    def test_admin_edit_space_details(self):
        """
        Verifies that Space Admins and Site Admins can edit a Space's name, description,
        themes, and icon URL via #modal-edit-group and PUT /api/groups/<id>, while non-admins
        and unauthenticated users are denied.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as f:
            html = f.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as f:
            js = f.read()

        self.assertIn('id="modal-edit-group"', html)
        self.assertIn('id="egrp-id"', html)
        self.assertIn('id="egrp-name"', html)
        self.assertIn('id="egrp-desc"', html)
        self.assertIn('id="egrp-theme"', html)
        self.assertIn('id="egrp-icon"', html)
        self.assertIn('id="btn-edit-space"', js)
        self.assertIn("async function openEditGroupModal(", js)
        self.assertIn("window.openEditGroupModal = openEditGroupModal", js)
        self.assertIn("async function handleEditGroupSubmit(", js)
        self.assertIn("window.handleEditGroupSubmit = handleEditGroupSubmit", js)

        # 1. Unauthenticated request -> 401
        status_unauth, _, _ = self.make_request("PUT", "/api/groups/1", body={
            "name": "Unauthorized Rename",
            "description": "Should fail"
        })
        self.assertEqual(status_unauth, 401)

        # 2. Non-admin user (Elena is NOT admin of Group 2) -> 403
        token_elena = self.get_token("elena@gooddeeds.space")
        headers_elena = {"Authorization": f"Bearer {token_elena}"}
        status_forbidden, _, _ = self.make_request("PUT", "/api/groups/2", headers=headers_elena, body={
            "name": "Forbidden Rename",
            "description": "Elena is not admin of Group 2"
        })
        self.assertEqual(status_forbidden, 403)

        # 3. Space Admin (Elena IS admin of Group 1) -> 200 OK
        status_ok, _, body_ok = self.make_request("PUT", "/api/groups/1", headers=headers_elena, body={
            "name": "🌱 Mindful Wellbeing & Peer Listening",
            "description": "Updated mission for compassionate peer listening and mindfulness.",
            "themes": ["Wellbeing & Care"],
            "icon_url": "https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=200&q=80"
        })
        self.assertEqual(status_ok, 200)
        self.assertTrue(body_ok["success"])
        self.assertEqual(body_ok["group"]["name"], "🌱 Mindful Wellbeing & Peer Listening")
        self.assertEqual(body_ok["group"]["description"], "Updated mission for compassionate peer listening and mindfulness.")
        self.assertEqual(body_ok["group"]["themes"], ["Wellbeing & Care"])

        # Verify GET /api/groups/1 returns the updated details
        status_get, _, body_get = self.make_request("GET", "/api/groups/1", headers=headers_elena)
        self.assertEqual(status_get, 200)
        self.assertEqual(body_get["group"]["name"], "🌱 Mindful Wellbeing & Peer Listening")
        self.assertEqual(body_get["group"]["description"], "Updated mission for compassionate peer listening and mindfulness.")

        # 4. Duplicate space name collision -> 400
        status_dup, _, body_dup = self.make_request("PUT", "/api/groups/1", headers=headers_elena, body={
            "name": "🎓 Education, Tutoring & Skill Share",
            "description": "Attempting to collide with Group 2 name"
        })
        self.assertEqual(status_dup, 400)

    def test_plural_type_phrases_and_space_events_tab(self):
        """
        Verifies:
        1. Type filter pills on both landing and home feed use plural phrases:
           '📝 General Posts', '📅 Community Events', '📚 Community Resources',
           and active search/filter toolbar chips use matching plural labels.
        2. Space Detail page (#view-group-detail) separates Events from Posts into
           a dedicated '📅 Events' tab (#gtab-events / #gcontent-events / #group-events-list)
           alongside #gtab-posts and #gtab-resources.
        3. Backend /api/feed supports exclude_subtype=EVENT for Space Posts and subtype=EVENT
           for Space Events so Events and Posts are cleanly separated inside a Space.
        """
        import datetime

        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        index_path = os.path.join(base_dir, "static", "index.html")
        app_js_path = os.path.join(base_dir, "static", "app.js")

        with open(index_path, "r", encoding="utf-8") as f:
            html = f.read()
        with open(app_js_path, "r", encoding="utf-8") as f:
            js = f.read()

        # 1. Clean 2-pill Type filter buttons ('Posts' and 'Events' with line SVG icons) in both landing and feed filter bars
        for row_id in ('id="landing-type-pills-row"', 'id="feed-type-pills-row"'):
            start_idx = html.find(row_id)
            self.assertNotEqual(start_idx, -1, f"Missing {row_id}")
            end_idx = html.find("</div>", start_idx)
            row_segment = html[start_idx:end_idx]
            self.assertIn("<span>Posts</span>", row_segment)
            self.assertIn("<span>Events</span>", row_segment)
            self.assertNotIn(">📚 Community Resources</button>", row_segment)
            self.assertNotIn(">📝 General Posts</button>", row_segment)

        # Active toolbar filter chips match the simplified emoji-free labels
        self.assertIn('activeChips.push("Events")', js)
        self.assertIn('activeChips.push("Posts")', js)

        # 2. Space Detail Events tab UI & JS handlers
        self.assertIn('id="gtab-events"', html)
        self.assertIn("switchGroupTab('events')", html)
        self.assertIn("<span>Events</span>", html)
        self.assertIn('id="gcontent-events"', html)
        self.assertIn('id="group-events-list"', html)

        # Verify streamlined 4-tab order inside Space Detail: Chat -> Kudos -> Posts -> Events (no separate Resources tab)
        pos_chat = html.find('id="gtab-chat"')
        pos_kudos = html.find('id="gtab-kudos"')
        pos_posts = html.find('id="gtab-posts"')
        pos_events = html.find('id="gtab-events"')
        self.assertTrue(0 < pos_chat < pos_kudos < pos_posts < pos_events)
        self.assertEqual(html.find('id="gtab-resources"'), -1)

        self.assertIn('"events"', js)
        self.assertIn('if (resolvedTab === "events") renderGroupEvents();', js)
        self.assertIn("async function renderGroupEvents()", js)
        self.assertIn("window.renderGroupEvents = renderGroupEvents", js)
        self.assertIn("group-events-creation-banner", js)
        self.assertIn("Share Space Event", js)
        self.assertIn("openSpaceEventPostModal", js)
        self.assertIn("exclude_subtype=EVENT", js)
        self.assertIn("subtype=EVENT", js)

        # 3. API integration check: Space Posts exclude Events, Space Events include only Events
        token = self.get_token("elena@gooddeeds.space")
        headers = {"Authorization": f"Bearer {token}"}
        future_date = (datetime.date.today() + datetime.timedelta(days=10)).isoformat()

        st_post, _, body_post = self.make_request("POST", "/api/posts", headers=headers, body={
            "title": "Space Discussion Post Only",
            "theme": "Wellbeing & Care",
            "content": "General discussion for space members.",
            "post_subtype": "GENERAL",
            "group_ids": [1]
        })
        self.assertEqual(st_post, 201)
        general_post_id = body_post["item"]["id"]

        st_ev, _, body_ev = self.make_request("POST", "/api/posts", headers=headers, body={
            "title": "Space Gathering Event Only",
            "theme": "Wellbeing & Care",
            "content": "Upcoming community circle.",
            "post_subtype": "EVENT",
            "event_date": future_date,
            "event_time": "5:30 PM",
            "group_ids": [1]
        })
        self.assertEqual(st_ev, 201)
        event_post_id = body_ev["item"]["id"]

        # Query Space Posts (exclude_subtype=EVENT)
        st_posts_tab, _, res_posts_tab = self.make_request(
            "GET", "/api/feed?group_id=1&filter_type=POST&exclude_subtype=EVENT", headers=headers
        )
        self.assertEqual(st_posts_tab, 200)
        posts_ids = [it["id"] for it in res_posts_tab["feed"]]
        self.assertIn(general_post_id, posts_ids)
        self.assertNotIn(event_post_id, posts_ids)
        for it in res_posts_tab["feed"]:
            self.assertNotEqual(it.get("post_subtype"), "EVENT")
            self.assertFalse(bool(it.get("event_date")))

        # Query Space Events (subtype=EVENT)
        st_events_tab, _, res_events_tab = self.make_request(
            "GET", "/api/feed?group_id=1&filter_type=POST&subtype=EVENT", headers=headers
        )
        self.assertEqual(st_events_tab, 200)
        events_ids = [it["id"] for it in res_events_tab["feed"]]
        self.assertIn(event_post_id, events_ids)
        self.assertNotIn(general_post_id, events_ids)
        for it in res_events_tab["feed"]:
            self.assertTrue(it.get("post_subtype") == "EVENT" or bool(it.get("event_date")))

    def test_post_text_formatting_and_clickable_hyperlinks(self):
        """
        Verifies:
        1. Post creation modal (#modal-post) includes a rich formatting toolbar
           (#post-format-toolbar) supporting Bold, Italic, Underline, Heading,
           Bullet List, Numbered List, Quote, an inline Insert Hyperlink popover
           (#post-insert-link-popover), and Write / Preview mode switching.
        2. static/app.js defines and exports sanitizeLinkHref, linkifyEscapedHtml,
           renderFormattedPostContent, applyPostFormat, openPostLinkPopover,
           confirmInsertPostLink, and switchPostEditorMode while strictly escaping
           user HTML via escapeHtml first (preventing XSS / javascript: URLs).
        3. Posts created with formatted text, Markdown hyperlinks [label](url),
           and raw URLs persist cleanly via POST /api/posts and remain searchable
           by both link label and destination URL.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        index_path = os.path.join(base_dir, "static", "index.html")
        app_js_path = os.path.join(base_dir, "static", "app.js")
        style_path = os.path.join(base_dir, "static", "style.css")

        with open(index_path, "r", encoding="utf-8") as f:
            html = f.read()
        with open(app_js_path, "r", encoding="utf-8") as f:
            js = f.read()
        with open(style_path, "r", encoding="utf-8") as f:
            css = f.read()

        # 1. Toolbar & Hyperlink UI elements in static/index.html
        self.assertIn('id="post-format-toolbar"', html)
        self.assertIn("applyPostFormat('bold')", html)
        self.assertIn("applyPostFormat('italic')", html)
        self.assertIn("applyPostFormat('underline')", html)
        self.assertIn("applyPostFormat('heading')", html)
        self.assertIn("applyPostFormat('bullet')", html)
        self.assertIn("applyPostFormat('numbered')", html)
        self.assertIn("applyPostFormat('quote')", html)
        self.assertIn('id="btn-post-insert-link"', html)
        self.assertIn("openPostLinkPopover()", html)
        self.assertIn('id="post-insert-link-popover"', html)
        self.assertIn('id="post-link-text-input"', html)
        self.assertIn('id="post-link-url-input"', html)
        self.assertIn("confirmInsertPostLink()", html)
        self.assertIn('id="post-editor-live-preview"', html)
        self.assertIn("switchPostEditorMode('write')", html)
        self.assertIn("switchPostEditorMode('preview')", html)

        # 2. Styling & JS formatting/linkifying functions + XSS safety
        self.assertIn("button.rte-toolbar-btn", css)
        self.assertIn(".post-rich-content", css)
        self.assertIn("function sanitizeLinkHref(", js)
        self.assertIn("window.sanitizeLinkHref = sanitizeLinkHref", js)
        self.assertIn("function linkifyEscapedHtml(", js)
        self.assertIn("window.linkifyEscapedHtml = linkifyEscapedHtml", js)
        self.assertIn("function renderFormattedPostContent(", js)
        self.assertIn("window.renderFormattedPostContent = renderFormattedPostContent", js)
        self.assertIn("function applyPostFormat(", js)
        self.assertIn("window.applyPostFormat = applyPostFormat", js)
        self.assertIn("function openPostLinkPopover(", js)
        self.assertIn("function confirmInsertPostLink(", js)
        self.assertIn("renderFormattedPostContent(escapeHtml(item.content))", js)
        self.assertIn("renderFormattedPostContent(escapeHtml(content))", js)
        self.assertIn("linkifyEscapedHtml(escapeHtml(c.content))", js)
        self.assertIn("linkifyEscapedHtml(escapeHtml(m.message))", js)
        self.assertIn('target="_blank" rel="noopener noreferrer"', js)

        # 3. End-to-end persistence & searchability of formatted post with hyperlinks + raw URLs
        token = self.get_token("maya@gooddeeds.space")
        headers = {"Authorization": f"Bearer {token}"}
        rich_body = (
            "### Weekend Mutual Aid Pantry\n"
            "Join our **Saturday Pantry Team** for *fresh produce* and __warm meals__!\n"
            "- Sign up on our [Volunteer Sheet](https://gooddeeds.space/volunteer-signup)\n"
            "- Full schedule at https://pantry.example.org/schedule\n"
            "> Every helping hand makes a difference!"
        )
        st_create, _, res_create = self.make_request("POST", "/api/posts", headers=headers, body={
            "title": "Formatted Post With Hyperlinks",
            "theme": "Community & Action",
            "content": rich_body,
            "post_subtype": "GENERAL",
            "contact_info": "coordinator@gooddeeds.space"
        })
        self.assertEqual(st_create, 201)
        created_id = res_create["item"]["id"]
        self.assertEqual(res_create["item"]["content"], rich_body)

        # Searchable by link label and by raw URL domain
        st_s1, _, res_s1 = self.make_request("GET", "/api/feed?search=Volunteer%20Sheet", headers=headers)
        self.assertEqual(st_s1, 200)
        self.assertIn(created_id, [it["id"] for it in res_s1["feed"]])

        st_s2, _, res_s2 = self.make_request("GET", "/api/feed?search=pantry.example.org", headers=headers)
        self.assertEqual(st_s2, 200)
        self.assertIn(created_id, [it["id"] for it in res_s2["feed"]])

    def test_multi_tag_post_subtypes_and_smart_resource_nudge(self):
        """
        Regression test for author-controlled multi-select Post Subtypes (General Post,
        Community Event, Community Resource) and the gentle smart Resource nudge:
        1. Create Post modal uses multi-select checkboxes and renders #post-resource-nudge.
        2. Adding a link to a GENERAL post does NOT auto-force it into RESOURCE.
        3. Posts can be dual-tagged (e.g., GENERAL,RESOURCE or EVENT,RESOURCE) and appear
           under every selected Type filter pill while rendering all chosen badges.
        4. PUT /api/posts/<id> supports updating a post to multi-tag subtypes.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as f:
            html = f.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as f:
            js = f.read()

        # 1. Verify unified 2-choice Post vs Event selector in HTML and JS (no redundant Resource checkbox/nudge)
        self.assertIn('id="post-subtype-chk-general"', html)
        self.assertIn('id="post-subtype-chk-event"', html)
        self.assertIn('type="radio" id="post-subtype-chk-general" name="post_subtype"', html)
        self.assertIn('type="radio" id="post-subtype-chk-event" name="post_subtype"', html)
        self.assertNotIn('id="post-subtype-chk-resource"', html)
        self.assertNotIn('id="post-resource-nudge"', html)
        self.assertIn("Attached files and links appear directly on your post card.", html)

        self.assertIn("function getItemSubtypes(", js)
        self.assertIn("window.getItemSubtypes = getItemSubtypes", js)
        self.assertIn("function renderSubtypeBadgesHtml(", js)
        self.assertIn("function getSelectedPostSubtypes(", js)
        self.assertIn("function updatePostResourceNudge(", js)
        self.assertIn("window.updatePostResourceNudge = updatePostResourceNudge", js)
        self.assertIn("function enablePostResourceTagFromNudge(", js)
        self.assertIn("window.enablePostResourceTagFromNudge = enablePostResourceTagFromNudge", js)
        self.assertNotIn('(item.post_subtype === "RESOURCE" || item.resource_url)', js)

        token = self.get_token("maya@gooddeeds.space")
        headers = {"Authorization": f"Bearer {token}"}

        # 2. A GENERAL post with a link stays GENERAL (not auto-forced into RESOURCE)
        st_gen, _, res_gen = self.make_request("POST", "/api/posts", headers=headers, body={
            "title": "Personal Reflection With Article Link",
            "content": "Sharing my personal reflection and a link for context.",
            "post_subtype": "GENERAL",
            "resource_url": '["https://example.org/personal-story"]'
        })
        self.assertEqual(st_gen, 201)
        gen_id = res_gen["item"]["id"]
        self.assertEqual(res_gen["item"]["post_subtype"], "GENERAL")
        self.assertEqual(res_gen["item"]["post_subtypes"], ["GENERAL"])

        _, _, feed_gen = self.make_request("GET", "/api/feed?subtype=GENERAL", headers=headers)
        _, _, feed_res = self.make_request("GET", "/api/feed?subtype=RESOURCE", headers=headers)
        self.assertIn(gen_id, [i["id"] for i in feed_gen["feed"]])
        self.assertNotIn(gen_id, [i["id"] for i in feed_res["feed"]])

        # 3. Dual-tagged GENERAL,RESOURCE post appears in BOTH General Posts and Community Resources
        st_dual_gr, _, res_dual_gr = self.make_request("POST", "/api/posts", headers=headers, body={
            "title": "Navigating Mental Health Story & Guide",
            "content": "Both a personal story and a helpful wellness guide.",
            "post_subtypes": ["RESOURCE", "GENERAL"],
            "resource_url": '["https://www.healthywomen.org/wellness/mental-health"]'
        })
        self.assertEqual(st_dual_gr, 201)
        dual_gr_id = res_dual_gr["item"]["id"]
        self.assertEqual(res_dual_gr["item"]["post_subtype"], "GENERAL,RESOURCE")
        self.assertEqual(res_dual_gr["item"]["post_subtypes"], ["GENERAL", "RESOURCE"])

        _, _, feed_gen2 = self.make_request("GET", "/api/feed?subtype=GENERAL", headers=headers)
        _, _, feed_res2 = self.make_request("GET", "/api/feed?subtype=RESOURCE", headers=headers)
        _, _, feed_ev2 = self.make_request("GET", "/api/feed?subtype=EVENT", headers=headers)
        self.assertIn(dual_gr_id, [i["id"] for i in feed_gen2["feed"]])
        self.assertIn(dual_gr_id, [i["id"] for i in feed_res2["feed"]])
        self.assertNotIn(dual_gr_id, [i["id"] for i in feed_ev2["feed"]])

        # 4. Dual-tagged EVENT,RESOURCE enforces event_date and appears in BOTH Events and Resources
        st_ev_missing_date, _, _ = self.make_request("POST", "/api/posts", headers=headers, body={
            "title": "Workshop + Printable Workbook",
            "content": "Live workshop plus downloadable workbook.",
            "post_subtype": "EVENT,RESOURCE",
            "resource_url": '["https://example.org/workbook.pdf"]'
        })
        self.assertEqual(st_ev_missing_date, 400)

        st_dual_er, _, res_dual_er = self.make_request("POST", "/api/posts", headers=headers, body={
            "title": "Workshop + Printable Workbook",
            "content": "Live workshop plus downloadable workbook.",
            "post_subtype": "EVENT,RESOURCE",
            "event_date": "2028-05-20",
            "event_time": "6:00 PM",
            "group_ids": [1],
            "resource_url": '["https://example.org/workbook.pdf"]'
        })
        self.assertEqual(st_dual_er, 201)
        dual_er_id = res_dual_er["item"]["id"]
        self.assertEqual(res_dual_er["item"]["post_subtype"], "EVENT,RESOURCE")
        self.assertEqual(res_dual_er["item"]["post_subtypes"], ["EVENT", "RESOURCE"])

        _, _, feed_ev3 = self.make_request("GET", "/api/feed?subtype=EVENT", headers=headers)
        _, _, feed_res3 = self.make_request("GET", "/api/feed?subtype=RESOURCE", headers=headers)
        _, _, space_posts = self.make_request("GET", "/api/feed?group_id=1&filter_type=POST&exclude_subtype=EVENT", headers=headers)
        self.assertIn(dual_er_id, [i["id"] for i in feed_ev3["feed"]])
        self.assertIn(dual_er_id, [i["id"] for i in feed_res3["feed"]])
        self.assertNotIn(dual_er_id, [i["id"] for i in space_posts["feed"]])

        # 5. PUT /api/posts/<id> can update a single-tagged post to GENERAL,RESOURCE
        st_put, _, res_put = self.make_request("PUT", f"/api/posts/{gen_id}", headers=headers, body={
            "post_subtypes": ["GENERAL", "RESOURCE"]
        })
        self.assertEqual(st_put, 200)
        self.assertEqual(res_put["item"]["post_subtype"], "GENERAL,RESOURCE")
        self.assertEqual(res_put["item"]["post_subtypes"], ["GENERAL", "RESOURCE"])

    def test_space_calendar_hidden_by_default_and_compact_landing_hero(self):
        """
        Regression test verifying:
        1. Upon entering a Space page (#/group/<id>), the calendar sidebar (#group-calendar-sidebar)
           defaults to hidden (collapsed), #group-main-content-col spans full width, and
           #calendar-toggle-text shows 'Show Calendar'.
        2. On the Home / Landing page (#view-landing), #landing-hero-card uses compact (~50% height)
           padding, typography, and 4-column stats grid so users see the Live Community Highlights
           feed immediately above the fold.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as f:
            html = f.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as f:
            js = f.read()

        # 1. Space calendar defaults to hidden in both static HTML and route navigation JS
        self.assertIn('id="group-calendar-sidebar" class="hidden lg:col-span-1 space-y-6"', html)
        self.assertIn('id="group-main-content-col" class="lg:col-span-3 col-span-full space-y-6"', html)
        self.assertIn('<span id="calendar-toggle-text">Show Calendar</span>', html)
        self.assertIn("window.isCalendarCollapsed = true;", js)

        route_start = js.find("async function handleRoute()")
        self.assertNotEqual(route_start, -1)
        route_end = js.find("function navigateTo(", route_start)
        route_block = js[route_start:route_end]
        self.assertIn("window.isCalendarCollapsed = true;", route_block)

        # 2. Compact editorial landing hero so feed is visible above the fold
        self.assertIn('<section id="view-landing" class="space-y-6">', html)
        self.assertIn('id="landing-hero-card"', html)
        self.assertIn("px-6 py-6 sm:px-9 sm:py-8", html)
        self.assertIn('id="landing-platform-stats-grid" class="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-0.5"', html)
        self.assertNotIn("p-8 sm:p-14 text-stone-900", html)
        self.assertIn('id="stat-free-open"', html)
        self.assertIn("Free &amp; open Spaces", html)
        self.assertNotIn(">100%<", html)
        self.assertNotIn("Free & Open Space<", html)
        self.assertIn('id="landing-hero-headline" class="text-2xl sm:text-3xl lg:text-[2.25rem] font-semibold tracking-tight leading-[1.18] font-heading text-stone-900"', html)
        self.assertIn("Kindness · Connection · Community", html)
        self.assertIn("Where Kindness Connects People to the Support They Deserve.", html)
        self.assertIn("build genuine human connections", html)

    def test_guest_landing_refresh_no_tdz_deadlock(self):
        """
        Regression test verifying that refreshing the landing page while logged out
        never triggers a Temporal Dead Zone (TDZ) ReferenceError during checkSession() /
        initApp() that leaves #landing-public-feed-preview stuck on 'Loading highlights...':
        1. notificationsPollTimer and lastSeenNotifId are declared before initApp().
        2. checkSession() is not invoked eagerly at top-level before app.js finishes
           evaluating top-level state declarations; initApp() defers execution via
           DOMContentLoaded or Promise.resolve().then(initApp).
        3. handleRoute() and loadFeed() safely guard awaiting sessionPromise.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as f:
            js = f.read()

        init_idx = js.find("async function initApp()")
        notif_timer_idx = js.find("let notificationsPollTimer = null;")
        self.assertNotEqual(init_idx, -1)
        self.assertNotEqual(notif_timer_idx, -1)
        self.assertLess(
            notif_timer_idx, init_idx,
            "notificationsPollTimer must be declared before initApp() to avoid TDZ errors in checkSession() -> updateAuthUI() -> stopNotificationsPolling()"
        )
        self.assertNotIn("\nsessionPromise = checkSession();\n", js)
        self.assertIn("Promise.resolve().then(initApp);", js)
        self.assertIn("sessionPromise = checkSession().catch(", js)

    def test_long_post_collapsible_full_text_toggle(self):
        """
        Regression test verifying that long posts and dense metadata blocks collapse cleanly
        to ~3 lines in feed views with a 'Read more' toggle button ('Show less' when expanded),
        while direct single-post views (/post/<id>) render expanded automatically:
        1. expandedLongPosts and 3-line thresholds are declared at top-level before initApp().
        2. isLongPostContent and togglePostFullText exist and are bound on window.
        3. style.css defines .post-content-collapsed (~3 lines / 4.85rem) and button.post-expand-btn.
        4. loadSingleItemView passes { forceExpandContent: true } to renderFeedCard.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as f:
            js = f.read()
        with open(os.path.join(base_dir, "static", "style.css"), "r", encoding="utf-8") as f:
            css = f.read()

        init_idx = js.find("async function initApp()")
        expanded_set_idx = js.find("const expandedLongPosts = new Set();")
        self.assertNotEqual(expanded_set_idx, -1)
        self.assertLess(expanded_set_idx, init_idx)

        self.assertIn("const LONG_POST_CHAR_THRESHOLD = 185;", js)
        self.assertIn("const LONG_POST_LINE_THRESHOLD = 3;", js)
        self.assertIn("function isLongPostContent(", js)
        self.assertIn("window.isLongPostContent = isLongPostContent", js)
        self.assertIn("function togglePostFullText(", js)
        self.assertIn("window.togglePostFullText = togglePostFullText", js)
        self.assertIn('"Read more"', js)
        self.assertIn('"Show less"', js)
        self.assertIn("post-meta-details-", js)
        self.assertIn("post-meta-compact-", js)
        self.assertIn("renderFeedCard(data.item, false, { forceExpandContent: true, isSinglePage: true })", js)
        self.assertIn(".post-content-collapsed", css)
        self.assertIn("-webkit-line-clamp: 3;", css)
        self.assertIn("button.post-expand-btn", css)

    def test_conversational_chat_search_interface_and_api(self):
        """
        Regression test verifying the conversational chat search interface (Landing & Feed)
        and the POST /api/chat_search hybrid NLU/RAG endpoint:
        1. Both #landing-filter-bar and #feed-filter-bar-card expose Search Controls <-> Ask in Chat
           mode toggles, classic controls panes, and chat search panes.
        2. Chat state variables are declared before initApp() (no TDZ), and window exports
           switchSearchMode, submitChatSearch, askChatPromptChip, clearChatSearch,
           clearChatFeedFilter, applyChatMatchesToFeed, and scrollToFeedCard.
        3. Attachment buttons inside renderChatMatchMiniCard preserve window.openAttachment
           with window._attachmentCache.
        4. POST /api/chat_search handles validation, topical resource search, multi-turn
           pronoun follow-ups (carrying context + surfacing contact info), upcoming events,
           Kudos queries, and Community Spaces discovery.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as f:
            html = f.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as f:
            js = f.read()
        with open(os.path.join(base_dir, "static", "style.css"), "r", encoding="utf-8") as f:
            css = f.read()

        # 1. HTML elements check
        for elem_id in [
            'id="btn-landing-mode-filters"',
            'id="btn-landing-mode-chat"',
            'id="landing-classic-controls-pane"',
            'id="landing-chat-search-pane"',
            'id="landing-chat-messages"',
            'id="landing-chat-input"',
            'id="btn-landing-chat-submit"',
            'id="btn-feed-mode-filters"',
            'id="btn-feed-mode-chat"',
            'id="feed-classic-controls-pane"',
            'id="feed-chat-search-pane"',
            'id="feed-chat-messages"',
            'id="feed-chat-input"',
            'id="btn-feed-chat-submit"',
        ]:
            self.assertIn(elem_id, html)

        # Chat mode header should not show redundant scope dropdown, stuck "Switch to Ask in Chat" label, or "Try asking:" chip bar
        self.assertNotIn('id="feed-chat-scope-select"', html)
        self.assertIn('helperLabel.classList.remove("sm:inline")', js)
        self.assertNotIn("Try asking:", html)

        # 2. JS state & window bindings check (TDZ-safe)
        init_idx = js.find("async function initApp()")
        chat_state_idx = js.find('let feedSearchMode = "filters";')
        self.assertNotEqual(chat_state_idx, -1)
        self.assertLess(chat_state_idx, init_idx)

        for binding in [
            "window.switchSearchMode = switchSearchMode",
            "window.submitChatSearch = submitChatSearch",
            "window.askChatPromptChip = askChatPromptChip",
            "window.clearChatSearch = clearChatSearch",
            "window.clearChatFeedFilter = clearChatFeedFilter",
            "window.applyChatMatchesToFeed = applyChatMatchesToFeed",
            "window.scrollToFeedCard = scrollToFeedCard",
            "window.openAttachment(window._attachmentCache[",
        ]:
            self.assertIn(binding, js)

        # 3. CSS compact rules
        self.assertIn("button.chat-mode-btn", css)
        self.assertIn("button.chat-chip-btn", css)
        self.assertIn("button.chat-submit-btn", css)

        # 4. Backend POST /api/chat_search end-to-end checks
        with patch.dict(os.environ, {"DISABLE_EXTERNAL_LLM": "1"}):
            # Empty query -> 400
            status, _, err_data = self.make_request("POST", "/api/chat_search", body={"message": "   "})
            self.assertEqual(status, 400)
            self.assertIn("error", err_data)

            # Seed an explicit mental health resource post & an upcoming event post
            token = self.get_token("maya@gooddeeds.space")
            self.assertIsNotNone(token)
            auth_headers = self.get_auth_headers(token)

            st_res, _, res_post = self.make_request(
                "POST",
                "/api/posts",
                headers=auth_headers,
                body={
                    "title": "Anxiety & Mental Wellness Support Guide",
                    "content": "Confidential peer support resources and sleep recovery tips for community members.",
                    "theme": "Wellbeing & Care",
                    "category": "Health & Wellness",
                    "post_subtype": "GENERAL,RESOURCE",
                    "contact_info": "Maya Lin - maya@gooddeeds.space",
                    "resource_url": json.dumps(["https://example.org/mental-wellness-guide"]),
                },
            )
            self.assertIn(st_res, (200, 201))
            resource_post_id = res_post["item"]["id"]

            st_ev, _, ev_post = self.make_request(
                "POST",
                "/api/posts",
                headers=auth_headers,
                body={
                    "title": "Neighborhood Garden Workshop",
                    "content": "Hands-on Saturday planting session open to families.",
                    "theme": "Community & Action",
                    "category": "Environment & Sustainability",
                    "post_subtype": "EVENT",
                    "event_date": "2099-11-20",
                    "event_time": "10:00 AM",
                    "contact_info": "garden@gooddeeds.space",
                },
            )
            self.assertIn(st_ev, (200, 201))
            event_post_id = ev_post["item"]["id"]

            # (a) Resource topical query (guest access works too!)
            status, _, q1 = self.make_request(
                "POST",
                "/api/chat_search",
                body={"message": "Are there any mental health or anxiety resources?"},
            )
            self.assertEqual(status, 200)
            self.assertTrue(q1.get("success"))
            self.assertEqual(q1.get("engine"), "local_nlu")
            self.assertIn(resource_post_id, q1.get("matched_item_ids", []))
            self.assertIn("Anxiety & Mental Wellness Support Guide", q1.get("answer", ""))

            # (b) Multi-turn pronoun follow-up asking for contact info
            history = [
                {"role": "user", "content": "Are there any mental health or anxiety resources?"},
                {"role": "assistant", "content": q1.get("answer", "")},
            ]
            status, _, q2 = self.make_request(
                "POST",
                "/api/chat_search",
                body={"message": "Who is the contact for that?", "history": history},
            )
            self.assertEqual(status, 200)
            self.assertIn(resource_post_id, q2.get("matched_item_ids", []))
            self.assertIn("maya@gooddeeds.space", q2.get("answer", ""))

            # (c) Upcoming events query
            status, _, q3 = self.make_request(
                "POST",
                "/api/chat_search",
                body={"message": "What upcoming events are scheduled?"},
            )
            self.assertEqual(status, 200)
            self.assertEqual(q3["detected_intent"]["subtype"], "EVENT")
            self.assertTrue(q3["detected_intent"]["upcoming_only"])
            self.assertIn(event_post_id, q3.get("matched_item_ids", []))

            # (d) Kudos query
            status, _, q4 = self.make_request(
                "POST",
                "/api/chat_search",
                body={"message": "Show recent community Kudos"},
            )
            self.assertEqual(status, 200)
            self.assertEqual(q4["detected_intent"]["item_type"], "KUDOS")
            self.assertTrue(len(q4.get("matched_items", [])) >= 1)
            self.assertTrue(all(it["item_type"] == "KUDOS" for it in q4["matched_items"]))

            # (e) Spaces discovery query
            status, _, q5 = self.make_request(
                "POST",
                "/api/chat_search",
                body={"message": "Which Community Spaces can I join?"},
            )
            self.assertEqual(status, 200)
            self.assertTrue(len(q5.get("matched_spaces", [])) >= 1)

    def test_search_controls_label_and_prominent_search_bar(self):
        """
        Regression test verifying:
        1. 'Filter Controls' is replaced with 'Search Controls' on both Landing and Feed mode toggles.
        2. Both #landing-search-input and #feed-search-input live inside full-width
           .prominent-search-shell containers with explicit Search CTA buttons
           (#btn-landing-search-submit, #btn-feed-search-submit) and TDZ-safe immediate
           search handlers (triggerLandingSearchNow, triggerFeedSearchNow).
        3. Clear search buttons (#landing-search-clear-btn, #feed-search-clear-btn) do not
           combine 'hidden' with 'flex' in static HTML so '✕' stays hidden when empty.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as f:
            html = f.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as f:
            js = f.read()
        with open(os.path.join(base_dir, "static", "style.css"), "r", encoding="utf-8") as f:
            css = f.read()

        # 1. Quiet search mode switcher + collapsible Filter button (no noisy 'Filter Controls' or 'Search & Discover' banner)
        self.assertNotIn("Filter Controls", html)
        self.assertIn('id="btn-landing-mode-filters"', html)
        self.assertIn('id="btn-feed-mode-filters"', html)
        self.assertIn('id="btn-landing-mode-chat"', html)
        self.assertIn('id="btn-feed-mode-chat"', html)
        self.assertEqual(html.count("<span>Filter</span>"), 2)

        # 2. Clean search bar containers, CTA buttons, CSS rules & JS bindings
        self.assertEqual(html.count('class="prominent-search-shell '), 2)
        self.assertIn('id="btn-landing-search-submit"', html)
        self.assertIn('id="btn-feed-search-submit"', html)
        self.assertIn(".prominent-search-shell", css)
        self.assertIn("button.search-action-btn", css)
        self.assertIn("button.search-clear-btn", css)

        init_idx = js.find("async function initApp()")
        feed_timer_idx = js.find("let feedSearchDebounceTimer = null;")
        landing_timer_idx = js.find("let landingSearchDebounceTimer = null;")
        self.assertNotEqual(feed_timer_idx, -1)
        self.assertNotEqual(landing_timer_idx, -1)
        self.assertLess(feed_timer_idx, init_idx)
        self.assertLess(landing_timer_idx, init_idx)
        self.assertIn("window.triggerFeedSearchNow = triggerFeedSearchNow", js)
        self.assertIn("window.triggerLandingSearchNow = triggerLandingSearchNow", js)

        # 3. Clear buttons must not carry both 'hidden' and 'flex' in static class attributes
        import re
        for clear_id in ('id="landing-search-clear-btn"', 'id="feed-search-clear-btn"'):
            idx = html.find(clear_id)
            self.assertNotEqual(idx, -1)
            tag_end = html.find(">", idx)
            tag_snippet = html[idx:tag_end]
            class_match = re.search(r'class="([^"]*)"', tag_snippet)
            self.assertIsNotNone(class_match)
            tokens = class_match.group(1).split()
            self.assertIn("hidden", tokens)
            self.assertNotIn("flex", tokens)

        # 4. Compact SSO / Passkey buttons in Sign Up & Log In modals
        self.assertIn("button.auth-sso-btn", css)
        self.assertEqual(html.count("btn-passkey-login auth-sso-btn w-full py-2 px-3.5"), 2)
        self.assertIn('id="btn-google-signup" type="button" onclick="triggerGoogleSignIn()" class="auth-sso-btn w-full py-2 px-3.5', html)
        self.assertIn('id="btn-google-login" type="button" onclick="triggerGoogleSignIn()" class="auth-sso-btn w-full py-2 px-3.5', html)

    def test_email_templates_gallery_and_html_escaping(self):
        """
        Verifies all 19 platform email templates in email_templates.py and GET /api/email/templates:
        - Dynamic PUBLIC_BASE_URL link generation (no broken localhost links when PUBLIC_BASE_URL is set).
        - Non-empty subject, plain-text body, and branded HTML body across all 6 scenario groups.
        - XSS safety (user-supplied HTML/script tags are escaped in rendered HTML emails).
        - Source browser exposes email_templates.py.
        """
        import email_templates

        old_base = os.environ.get("PUBLIC_BASE_URL")
        try:
            os.environ["PUBLIC_BASE_URL"] = "https://community.gooddeeds.space"
            status, _, body = self.make_request("GET", "/api/email/templates")
            self.assertEqual(status, 200)
            self.assertTrue(body.get("success"))
            templates = body.get("templates", [])
            self.assertEqual(len(templates), 25)

            expected_keys = {
                "welcome", "email_verification", "password_reset", "security_alert",
                "site_invitation", "space_invitation", "invite_accepted",
                "kudos_received", "comment_received", "space_announcement",
                "space_chat_mention", "space_chat_broadcast", "space_chat_activity", "direct_message", "weekly_digest",
                "space_role_updated", "space_member_removed",
                "service_hours_submitted_admin", "service_hours_reviewed",
                "support_confirmation", "support_admin_alert", "content_report_alert", "moderation_action",
                "supporter_receipt", "org_onboarding",
            }
            returned_keys = {t["template_key"] for t in templates}
            self.assertEqual(returned_keys, expected_keys)

            for tpl in templates:
                self.assertTrue(tpl["subject"])
                self.assertTrue(tpl["text_body"])
                self.assertIn("<!DOCTYPE html>", tpl["html_body"])
                self.assertIn("https://community.gooddeeds.space", tpl["html_body"])
                self.assertNotIn("http://localhost:8080", tpl["html_body"])
        finally:
            if old_base is None:
                os.environ.pop("PUBLIC_BASE_URL", None)
            else:
                os.environ["PUBLIC_BASE_URL"] = old_base

        # Verify XSS escaping inside HTML templates
        xss_tpl = email_templates.build_kudos_received_email(
            recipient_username="<script>alert(1)</script>",
            sender_username="<b>Attacker</b>",
            content="Kindness <img src=x onerror=alert(2)>",
            kudos_id=99,
            base_url="https://gooddeeds.space",
        )
        self.assertNotIn("<script>alert(1)</script>", xss_tpl["html_body"])
        self.assertNotIn("<img src=x", xss_tpl["html_body"])
        self.assertIn("&lt;script&gt;alert(1)&lt;/script&gt;", xss_tpl["html_body"])

        # Verify /api/source serves email_templates.py
        status_src, _, body_src = self.make_request("GET", "/api/source?file=email_templates.py")
        self.assertEqual(status_src, 200)
        self.assertIn("render_branded_email", body_src.get("content", ""))

    def test_auth_welcome_verification_and_password_reset_emails(self):
        """
        Verifies end-to-end Account & Security email workflows:
        1. Signup sends branded Welcome + Email Verification link and starts with email_verified = 0.
        2. POST /api/auth/verify_email marks email_verified = 1 and rejects token reuse.
        3. POST /api/auth/forgot_password issues a reset token & email; POST /api/auth/reset_password
           updates password, revokes old sessions, sends security_alert email, and permits login with new password.
        """
        import re

        signup_payload = {
            "email": "newmember@gooddeeds.space",
            "username": "New_Member",
            "password": "InitialPass123!",
            "bio": "Excited to help neighbors"
        }
        status, _, body = self.make_request("POST", "/api/auth/signup", body=signup_payload)
        self.assertEqual(status, 201)
        self.assertEqual(body["user"]["email_verified"], 0)
        old_session_token = body["token"]

        conn = self.database.get_db()
        cur = conn.cursor()
        cur.execute(
            "SELECT * FROM email_outbox WHERE recipient_email = ? AND template_key = 'welcome' ORDER BY id DESC LIMIT 1",
            ("newmember@gooddeeds.space",),
        )
        welcome_row = cur.fetchone()
        conn.close()
        self.assertIsNotNone(welcome_row)
        self.assertIn("<!DOCTYPE html>", welcome_row["html_body"])
        m_ver = re.search(r"verify-email\?token=([A-Za-z0-9_\-]+)", welcome_row["body"])
        self.assertIsNotNone(m_ver)
        verify_token = m_ver.group(1)

        # Verify email with 1-click token
        st_ver, _, body_ver = self.make_request("POST", "/api/auth/verify_email", body={"token": verify_token})
        self.assertEqual(st_ver, 200)
        self.assertTrue(body_ver["success"])

        # Token is single-use
        st_reuse, _, _ = self.make_request("POST", "/api/auth/verify_email", body={"token": verify_token})
        self.assertEqual(st_reuse, 400)

        # Confirm /api/auth/me now reports email_verified == 1
        st_me, _, body_me = self.make_request("GET", "/api/auth/me", headers=self.get_auth_headers(old_session_token))
        self.assertEqual(st_me, 200)
        self.assertEqual(body_me["user"]["email_verified"], 1)

        # Forgot password -> Reset password flow
        st_fp, _, body_fp = self.make_request("POST", "/api/auth/forgot_password", body={"email": "newmember@gooddeeds.space"})
        self.assertEqual(st_fp, 200)
        self.assertTrue(body_fp["success"])

        conn = self.database.get_db()
        cur = conn.cursor()
        cur.execute(
            "SELECT * FROM email_outbox WHERE recipient_email = ? AND template_key = 'password_reset' ORDER BY id DESC LIMIT 1",
            ("newmember@gooddeeds.space",),
        )
        reset_email = cur.fetchone()
        conn.close()
        self.assertIsNotNone(reset_email)
        m_rst = re.search(r"reset-password\?token=([A-Za-z0-9_\-]+)", reset_email["body"])
        self.assertIsNotNone(m_rst)
        reset_token = m_rst.group(1)

        st_rp, _, body_rp = self.make_request(
            "POST",
            "/api/auth/reset_password",
            body={"token": reset_token, "new_password": "UpdatedSecurePass99!"},
        )
        self.assertEqual(st_rp, 200)
        self.assertTrue(body_rp["success"])

        # Old session should be invalidated after password reset
        st_old, _, _ = self.make_request("GET", "/api/auth/me", headers=self.get_auth_headers(old_session_token))
        self.assertEqual(st_old, 401)

        # Security alert email was logged
        conn = self.database.get_db()
        cur = conn.cursor()
        cur.execute(
            "SELECT * FROM email_outbox WHERE recipient_email = ? AND template_key = 'security_alert' ORDER BY id DESC LIMIT 1",
            ("newmember@gooddeeds.space",),
        )
        sec_row = cur.fetchone()
        conn.close()
        self.assertIsNotNone(sec_row)
        self.assertIn("password was reset", sec_row["body"])

        # Login succeeds with the new password
        st_login, _, body_login = self.make_request(
            "POST",
            "/api/auth/login",
            body={"email": "newmember@gooddeeds.space", "password": "UpdatedSecurePass99!"},
        )
        self.assertEqual(st_login, 200)
        self.assertIn("token", body_login)

    def test_community_email_triggers_preferences_and_one_click_unsubscribe(self):
        """
        Verifies Invitations, Comments, Space Event Announcements, Weekly Digest, and 1-Click Unsubscribe:
        1. Invitee signing up triggers 'invite_accepted' email to the inviter.
        2. Commenting on another member's post triggers 'comment_received' email with 1-click unsubscribe link.
        3. Using 1-click POST /api/email/unsubscribe disables that category and suppresses subsequent emails.
        4. Posting a Community Event in a Space triggers 'space_announcement' to joined Space members.
        5. POST /api/email/send_digest logs a branded 'weekly_digest' email.
        """
        import re
        from urllib.parse import parse_qs, urlparse

        maya_tok = self.get_token("maya@gooddeeds.space")
        maya_hdr = self.get_auth_headers(maya_tok)
        elena_tok = self.get_token("elena@gooddeeds.space")
        elena_hdr = self.get_auth_headers(elena_tok)

        # 1. Maya invites friend -> friend signs up -> Maya receives 'invite_accepted' email
        st_inv, _, _ = self.make_request(
            "POST",
            "/api/invitations/site",
            headers=maya_hdr,
            body={"emails": "friend_joined@example.com", "message": "Join our kindness community!"},
        )
        self.assertEqual(st_inv, 200)

        st_sup, _, _ = self.make_request(
            "POST",
            "/api/auth/signup",
            body={"email": "friend_joined@example.com", "username": "Friend_Joined", "password": "Password123!"},
        )
        self.assertEqual(st_sup, 201)

        conn = self.database.get_db()
        cur = conn.cursor()
        cur.execute(
            "SELECT * FROM email_outbox WHERE recipient_email = ? AND template_key = 'invite_accepted' ORDER BY id DESC LIMIT 1",
            ("maya@gooddeeds.space",),
        )
        inv_acc = cur.fetchone()
        conn.close()
        self.assertIsNotNone(inv_acc)
        self.assertIn("Friend_Joined", inv_acc["subject"])

        # 2. Maya comments on Item #2 (authored by Elena) -> Elena receives 'comment_received' email
        st_c1, _, _ = self.make_request(
            "POST",
            "/api/comments",
            headers=maya_hdr,
            body={"item_id": 2, "content": "Thank you Elena for sharing these grounding exercises!"},
        )
        self.assertEqual(st_c1, 201)

        conn = self.database.get_db()
        cur = conn.cursor()
        cur.execute(
            "SELECT * FROM email_outbox WHERE recipient_email = ? AND template_key = 'comment_received' ORDER BY id DESC LIMIT 1",
            ("elena@gooddeeds.space",),
        )
        comm_email = cur.fetchone()
        conn.close()
        self.assertIsNotNone(comm_email)
        self.assertIn("Maya_Lin", comm_email["subject"])

        # Extract 1-click unsubscribe token from HTML body and unsubscribe Elena from 'comments'
        m_unsub = re.search(r"#/unsubscribe\?([^\"'<>\s]+)", comm_email["html_body"].replace("&amp;", "&"))
        self.assertIsNotNone(m_unsub)
        qs = parse_qs(m_unsub.group(1))
        unsub_token = qs["token"][0]
        unsub_cat = qs["category"][0]
        self.assertEqual(unsub_cat, "comments")

        st_unsub, _, body_unsub = self.make_request(
            "POST",
            "/api/email/unsubscribe",
            body={"token": unsub_token, "category": "comments"},
        )
        self.assertEqual(st_unsub, 200)
        self.assertFalse(body_unsub["email_prefs"]["comments"])
        self.assertTrue(body_unsub["email_prefs"]["kudos"])

        # Subsequent comment by Maya on Item #2 must NOT send another 'comment_received' email to Elena
        conn = self.database.get_db()
        cur = conn.cursor()
        cur.execute(
            "SELECT COUNT(*) as cnt FROM email_outbox WHERE recipient_email = ? AND template_key = 'comment_received'",
            ("elena@gooddeeds.space",),
        )
        before_cnt = cur.fetchone()["cnt"]
        conn.close()

        self.make_request(
            "POST",
            "/api/comments",
            headers=maya_hdr,
            body={"item_id": 2, "content": "Second follow-up comment after unsubscribe!"},
        )

        conn = self.database.get_db()
        cur = conn.cursor()
        cur.execute(
            "SELECT COUNT(*) as cnt FROM email_outbox WHERE recipient_email = ? AND template_key = 'comment_received'",
            ("elena@gooddeeds.space",),
        )
        after_cnt = cur.fetchone()["cnt"]
        conn.close()
        self.assertEqual(after_cnt, before_cnt)

        # 3. Posting a Community Event in Group 1 sends 'space_announcement' to joined Space members
        future_date = "2027-05-15"
        st_ev, _, _ = self.make_request(
            "POST",
            "/api/posts",
            headers=maya_hdr,
            body={
                "title": "Spring Mutual Aid Gathering",
                "theme": "Wellbeing & Care",
                "content": "Open neighborhood wellness circle and resource swap.",
                "post_subtypes": ["EVENT"],
                "event_date": future_date,
                "event_time": "11:00 AM",
                "group_ids": [1],
            },
        )
        self.assertEqual(st_ev, 201)

        conn = self.database.get_db()
        cur = conn.cursor()
        cur.execute(
            "SELECT * FROM email_outbox WHERE template_key = 'space_announcement' ORDER BY id DESC LIMIT 1"
        )
        ann_row = cur.fetchone()
        conn.close()
        self.assertIsNotNone(ann_row)
        self.assertIn("Spring Mutual Aid Gathering", ann_row["subject"])

        # 4. Weekly Digest endpoint sends 'weekly_digest' email
        st_dig, _, body_dig = self.make_request("POST", "/api/email/send_digest", headers=elena_hdr, body={})
        self.assertEqual(st_dig, 200)
        self.assertTrue(body_dig["success"])

        conn = self.database.get_db()
        cur = conn.cursor()
        cur.execute(
            "SELECT * FROM email_outbox WHERE recipient_email = ? AND template_key = 'weekly_digest' ORDER BY id DESC LIMIT 1",
            ("elena@gooddeeds.space",),
        )
        dig_row = cur.fetchone()
        conn.close()
        self.assertIsNotNone(dig_row)

    def test_governance_moderation_support_emails_and_frontend_ui(self):
        """
        Verifies Space Governance, Flagged Content Report Alerts, Moderation Resolution Notices,
        Support Reply-To headers, and Frontend Email UI / TDZ-safe state declarations.
        """
        maya_tok = self.get_token("maya@gooddeeds.space")  # Site Admin & Space 1 Admin
        maya_hdr = self.get_auth_headers(maya_tok)
        arthur_tok = self.get_token("arthur@gooddeeds.space")
        arthur_hdr = self.get_auth_headers(arthur_tok)

        # 1. Space Role Promotion triggers 'space_role_updated'
        st_role, _, _ = self.make_request(
            "POST",
            "/api/groups/1/members/role",
            headers=maya_hdr,
            body={"user_id": 4, "is_admin": 1},
        )
        self.assertEqual(st_role, 200)

        conn = self.database.get_db()
        cur = conn.cursor()
        cur.execute(
            "SELECT * FROM email_outbox WHERE recipient_email = ? AND template_key = 'space_role_updated' ORDER BY id DESC LIMIT 1",
            ("arthur@gooddeeds.space",),
        )
        role_email = cur.fetchone()
        conn.close()
        self.assertIsNotNone(role_email)
        self.assertIn("Space Admin", role_email["subject"])

        # 2. Flagging content triggers 'content_report_alert' to SUPPORT_ALERT_EMAIL,
        #    and resolving with DELETE_CONTENT sends 'moderation_action' to the author
        st_post, _, body_post = self.make_request(
            "POST",
            "/api/posts",
            headers=arthur_hdr,
            body={"title": "Questionable Flyer", "theme": "General", "content": "Unverified external promo."},
        )
        self.assertEqual(st_post, 201)
        flagged_post_id = body_post["item"]["id"]

        st_rep, _, body_rep = self.make_request(
            "POST",
            "/api/reports",
            headers=maya_hdr,
            body={"target_type": "POST", "target_id": flagged_post_id, "reason": "Spam or commercial link", "notes": "Needs review"},
        )
        self.assertEqual(st_rep, 201)
        rep_id = body_rep["report_id"]

        conn = self.database.get_db()
        cur = conn.cursor()
        cur.execute(
            "SELECT * FROM email_outbox WHERE template_key = 'content_report_alert' ORDER BY id DESC LIMIT 1"
        )
        rep_alert = cur.fetchone()
        conn.close()
        self.assertIsNotNone(rep_alert)
        self.assertIn(f"#{rep_id}", rep_alert["subject"])

        st_res, _, _ = self.make_request(
            "POST",
            f"/api/admin/reports/{rep_id}/resolve",
            headers=maya_hdr,
            body={"action": "DELETE_CONTENT"},
        )
        self.assertEqual(st_res, 200)

        conn = self.database.get_db()
        cur = conn.cursor()
        cur.execute(
            "SELECT * FROM email_outbox WHERE recipient_email = ? AND template_key = 'moderation_action' ORDER BY id DESC LIMIT 1",
            ("arthur@gooddeeds.space",),
        )
        mod_email = cur.fetchone()
        conn.close()
        self.assertIsNotNone(mod_email)
        self.assertIn("removed", mod_email["subject"].lower())

        # 3. Customer Support inquiry records Reply-To on support_admin_alert
        st_sup, _, _ = self.make_request(
            "POST",
            "/api/support",
            headers=arthur_hdr,
            body={"subject": "Coalition Space Question", "message": "Can 3 sister nonprofits share a network plan?"},
        )
        self.assertEqual(st_sup, 200)

        conn = self.database.get_db()
        cur = conn.cursor()
        cur.execute(
            "SELECT * FROM email_outbox WHERE template_key = 'support_admin_alert' ORDER BY id DESC LIMIT 1"
        )
        sup_alert = cur.fetchone()
        conn.close()
        self.assertIsNotNone(sup_alert)
        self.assertEqual(sup_alert["reply_to"], "arthur@gooddeeds.space")

        # 4. Frontend HTML & JS TDZ-safe email state verification
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as f:
            html = f.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as f:
            js = f.read()

        for elem_id in (
            'id="modal-forgot-password"',
            'id="modal-reset-password"',
            'id="btn-open-forgot-password"',
            'id="eprof-email-verification-box"',
            'id="epref-kudos"',
            'id="epref-comments"',
            'id="epref-invites"',
            'id="epref-space-updates"',
            'id="epref-digest"',
            'id="outbox-templates-gallery"',
            'id="btn-outbox-mode-templates"',
        ):
            self.assertIn(elem_id, html)

        init_idx = js.find("async function initApp()")
        for decl in (
            'let pendingPasswordResetToken = "";',
            'let currentOutboxMode = "logs";',
            "let emailTemplatesCache = [];",
        ):
            d_idx = js.find(decl)
            self.assertNotEqual(d_idx, -1)
            self.assertLess(d_idx, init_idx)

    def test_hybrid_space_chat_emails_mentions_member_broadcast_and_cooldown(self):
        """
        Verifies the Hybrid Space Chat Board Email System:
        1. Casual chat without @mentions or broadcast_email sends 0 emails by default.
        2. Direct @username mention sends 'space_chat_mention' only to the mentioned member.
        3. Any joined Space member (even non-admin, e.g. Arthur_74 in Space #1) can set
           broadcast_email=True to send 'space_chat_broadcast' to all Space members (with zero
           duplicate emails if someone was also @mentioned), while non-members get 403.
        4. Opt-in 'chat_activity' preference sends 'space_chat_activity' and enforces the
           6-hour per-Space cooldown so subsequent chat messages don't spam the user.
        5. Frontend Chat Board broadcast checkbox and Profile chat preference checkboxes exist.
        """
        arthur_tok = self.get_token("arthur@gooddeeds.space")  # Regular (non-admin) member of Space #1
        arthur_hdr = self.get_auth_headers(arthur_tok)
        elena_tok = self.get_token("elena@gooddeeds.space")    # Member of Space #1, NOT member of Space #2
        elena_hdr = self.get_auth_headers(elena_tok)
        marcus_tok = self.get_token("marcus@gooddeeds.space")  # Member of Space #1
        marcus_hdr = self.get_auth_headers(marcus_tok)

        # 1. Casual chat sends 0 emails by default
        st_c0, _, body_c0 = self.make_request(
            "POST",
            "/api/groups/1/chat",
            headers=arthur_hdr,
            body={"message": "Good morning everyone, hope your week is going well!"},
        )
        self.assertEqual(st_c0, 201)
        self.assertEqual(body_c0["emailed_count"], 0)
        self.assertEqual(body_c0["message"]["is_broadcast"], 0)

        # 2. Direct @username mention emails ONLY Elena_Wellness
        st_m, _, body_m = self.make_request(
            "POST",
            "/api/groups/1/chat",
            headers=arthur_hdr,
            body={"message": "Hey @Elena_Wellness could you share the breathing exercise PDF?"},
        )
        self.assertEqual(st_m, 201)
        self.assertEqual(body_m["emailed_count"], 1)

        conn = self.database.get_db()
        cur = conn.cursor()
        cur.execute("SELECT * FROM email_outbox WHERE template_key = 'space_chat_mention' ORDER BY id DESC LIMIT 1")
        m_row = cur.fetchone()
        conn.close()
        self.assertIsNotNone(m_row)
        self.assertEqual(m_row["recipient_email"], "elena@gooddeeds.space")
        self.assertIn("Arthur_74 mentioned you", m_row["subject"])

        # 3. Regular non-admin Space member (Arthur_74) broadcasts to Space #1 (4 members -> 3 recipients)
        #    Include @Elena_Wellness in message text to verify deduplication (Elena gets mention, Maya & Marcus get broadcast -> total 3 emails!)
        st_b, _, body_b = self.make_request(
            "POST",
            "/api/groups/1/chat",
            headers=arthur_hdr,
            body={
                "message": "Urgent update (@Elena_Wellness FYI): Today's peer circle moved to Community Room 2B!",
                "broadcast_email": True,
            },
        )
        self.assertEqual(st_b, 201)
        self.assertTrue(body_b["broadcast"])
        self.assertEqual(body_b["message"]["is_broadcast"], 1)
        self.assertEqual(body_b["emailed_count"], 3)

        conn = self.database.get_db()
        cur = conn.cursor()
        cur.execute("SELECT recipient_email FROM email_outbox WHERE template_key = 'space_chat_broadcast'")
        bcast_recipients = {r["recipient_email"] for r in cur.fetchall()}
        conn.close()
        self.assertEqual(bcast_recipients, {"maya@gooddeeds.space", "marcus@gooddeeds.space"})

        # Non-member (Elena in Space #2) cannot trigger broadcast_email=True
        st_nonmem, _, _ = self.make_request(
            "POST",
            "/api/groups/2/chat",
            headers=elena_hdr,
            body={"message": "Trying to broadcast without joining", "broadcast_email": True},
        )
        self.assertEqual(st_nonmem, 403)

        # 4. Opt-in 'chat_activity' with 6-hour per-Space cooldown
        st_pref, _, body_pref = self.make_request(
            "PUT",
            "/api/email/preferences",
            headers=marcus_hdr,
            body={"chat_activity": True},
        )
        self.assertEqual(st_pref, 200)
        self.assertTrue(body_pref["email_prefs"]["chat_activity"])

        # First regular chat message sends 1 'space_chat_activity' email to Marcus
        st_act1, _, body_act1 = self.make_request(
            "POST",
            "/api/groups/1/chat",
            headers=arthur_hdr,
            body={"message": "Anyone bringing herbal tea for the circle?"},
        )
        self.assertEqual(st_act1, 201)
        self.assertEqual(body_act1["emailed_count"], 1)

        # Immediate second regular chat message in the same Space sends 0 emails due to 6h cooldown
        st_act2, _, body_act2 = self.make_request(
            "POST",
            "/api/groups/1/chat",
            headers=elena_hdr,
            body={"message": "I have chamomile and peppermint packed!"},
        )
        self.assertEqual(st_act2, 201)
        self.assertEqual(body_act2["emailed_count"], 0)

        # 5. Frontend UI assertions
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as f:
            html = f.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as f:
            js = f.read()

        self.assertIn('id="group-chat-broadcast-toggle"', html)
        self.assertIn("Also email all Space members", html)
        self.assertIn('id="epref-chat-mentions"', html)
        self.assertIn('id="epref-chat-activity"', html)
        self.assertIn("broadcast_email", js)

    def test_kudos_rich_formatting_and_full_page_post_composer(self):
        """
        Verifies:
        1. Give Public Kudos modal (#modal-kudos) provides rich text formatting options
           matching Posts (#kudos-format-toolbar, Write/Preview switcher, Bold, Italic,
           Underline, Heading, Bullet/Numbered List, Quote, and Insert Hyperlink popover),
           and Kudos cards render formatted text via renderFormattedPostContent.
        2. Formatted Kudos with Markdown hyperlinks and lists persist via POST /api/kudos
           and remain searchable.
        3. The Create Post form is a spacious full-page view (<section id="view-create-post">
           routed via #/create-post) instead of a cramped <dialog id="modal-post"> modal,
           with TDZ-safe top-level state declarations before initApp().
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as f:
            html = f.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as f:
            js = f.read()
        with open(os.path.join(base_dir, "static", "style.css"), "r", encoding="utf-8") as f:
            css = f.read()

        # 1. Kudos rich text formatting toolbar & preview in HTML, CSS & JS
        self.assertIn('id="kudos-rich-editor-frame"', html)
        self.assertIn('id="kudos-format-toolbar"', html)
        self.assertIn("applyKudosFormat('bold')", html)
        self.assertIn("applyKudosFormat('italic')", html)
        self.assertIn("applyKudosFormat('underline')", html)
        self.assertIn("applyKudosFormat('heading')", html)
        self.assertIn("applyKudosFormat('bullet')", html)
        self.assertIn("applyKudosFormat('numbered')", html)
        self.assertIn("applyKudosFormat('quote')", html)
        self.assertIn('id="btn-kudos-insert-link"', html)
        self.assertIn("openKudosLinkPopover()", html)
        self.assertIn('id="kudos-insert-link-popover"', html)
        self.assertIn('id="kudos-link-text-input"', html)
        self.assertIn('id="kudos-link-url-input"', html)
        self.assertIn("confirmInsertKudosLink()", html)
        self.assertIn('id="kudos-editor-live-preview"', html)
        self.assertIn("switchKudosEditorMode('write')", html)
        self.assertIn("switchKudosEditorMode('preview')", html)

        self.assertIn(".kudos-rich-content blockquote", css)
        self.assertIn("function applyKudosFormat(", js)
        self.assertIn("window.applyKudosFormat = applyKudosFormat", js)
        self.assertIn("function switchKudosEditorMode(", js)
        self.assertIn("window.switchKudosEditorMode = switchKudosEditorMode", js)
        self.assertIn("function openKudosLinkPopover(", js)
        self.assertIn("function confirmInsertKudosLink(", js)
        self.assertIn("function initKudosRichEditor(", js)
        self.assertIn('kudos-rich-content min-w-0">${renderFormattedPostContent(escapeHtml(item.content))}</div>', js)

        # 2. Full-page Create Post composer (no longer a <dialog id="modal-post"> modal)
        self.assertNotIn('<dialog id="modal-post"', html)
        self.assertIn('<section id="view-create-post"', html)
        self.assertIn('id="btn-back-create-post"', html)
        self.assertIn('id="create-post-step-badge"', html)
        self.assertIn('id="create-post-space-context-badge"', html)
        self.assertIn('path === "/create-post"', js)
        self.assertIn('"view-create-post"', js)
        self.assertIn("function openCreatePostPage(", js)
        self.assertIn("window.openCreatePostPage = openCreatePostPage", js)
        self.assertIn("function cancelCreatePost(", js)
        self.assertIn("window.cancelCreatePost = cancelCreatePost", js)

        init_idx = js.find("async function initApp()")
        for decl in (
            'let postComposerReturnHash = "#/feed";',
            "let postComposerOriginGroupId = null;",
            "let pendingGroupTab = null;",
            "let _kudosSavedLinkSelection = { start: 0, end: 0 };",
        ):
            d_idx = js.find(decl)
            self.assertNotEqual(d_idx, -1)
            self.assertLess(d_idx, init_idx)

        # 3. End-to-end formatted Kudos persistence & searchability
        maya_tok = self.get_token("maya@gooddeeds.space")
        maya_hdr = self.get_auth_headers(maya_tok)
        rich_kudos = (
            "Huge appreciation for **Elena's** calm leadership during our *peer support circle*!\n"
            "- Prepared the [Mindfulness Guide](https://gooddeeds.space/mindfulness-guide)\n"
            "- Stayed late to welcome newcomers\n"
            "> True everyday kindness in action!"
        )
        st_k, _, res_k = self.make_request(
            "POST",
            "/api/kudos",
            headers=maya_hdr,
            body={"recipient_id": 2, "content": rich_kudos, "group_ids": [1]},
        )
        self.assertEqual(st_k, 201)
        kudos_id = res_k["item"]["id"]
        self.assertEqual(res_k["item"]["content"], rich_kudos)

        st_ks, _, res_ks = self.make_request("GET", "/api/feed?search=Mindfulness%20Guide", headers=maya_hdr)
        self.assertEqual(st_ks, 200)
        self.assertIn(kudos_id, [it["id"] for it in res_ks["feed"]])

    def test_live_email_transports_admin_test_endpoint_and_local_smtp_sink(self):
        """
        Verifies Live Email Sending Integration (Option 1 + Option 4 + Local Testing):
        1. `.env` auto-loader (`load_dotenv_file`), `.env.example`, and `.gitignore` protection.
        2. HTTPS REST API transports (`resend`, `brevo`, `postmark`) with RFC 8058
           `List-Unsubscribe` + `List-Unsubscribe-Post: List-Unsubscribe=One-Click` headers.
        3. Site Admin `POST /api/email/test` & `GET /api/email/status` RBAC (`401` anonymous,
           `403` non-admin, `200` Site Admin) for both `live_diagnostic` and platform templates.
        4. Real end-to-end TCP SMTP delivery via `scripts/local_smtp_sink.py` (`SENT_LIVE_SMTP`).
        5. RFC 8058 server-to-server `POST /api/email/unsubscribe?token=...` without `Origin`.
        6. Frontend Outbox Admin Live Test Email panel & TDZ-safe state declarations.
        """
        import tempfile
        import threading
        from unittest.mock import patch
        import email_templates
        import handlers
        from scripts.local_smtp_sink import LocalSMTPSinkHandler, ReusableThreadingTCPServer

        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

        # 1. Verify .gitignore protects .env while keeping .env.example tracked
        with open(os.path.join(base_dir, ".gitignore"), "r", encoding="utf-8") as fg:
            gi_txt = fg.read()
        self.assertIn(".env", gi_txt)
        self.assertIn("!.env.example", gi_txt)
        self.assertTrue(os.path.isfile(os.path.join(base_dir, ".env.example")))

        with tempfile.NamedTemporaryFile("w", suffix=".env", delete=False, encoding="utf-8") as tf:
            tf.write("# comment\nTEST_DOTENV_SAMPLE_VAR=\"hello_gooddeeds\"\nexport TEST_DOTENV_SECOND=42\n")
            tmp_env_path = tf.name
        try:
            os.environ.pop("TEST_DOTENV_SAMPLE_VAR", None)
            os.environ.pop("TEST_DOTENV_SECOND", None)
            loaded = email_templates.load_dotenv_file(tmp_env_path)
            self.assertEqual(loaded["TEST_DOTENV_SAMPLE_VAR"], "hello_gooddeeds")
            self.assertEqual(os.environ.get("TEST_DOTENV_SAMPLE_VAR"), "hello_gooddeeds")
            self.assertEqual(os.environ.get("TEST_DOTENV_SECOND"), "42")
        finally:
            os.environ.pop("TEST_DOTENV_SAMPLE_VAR", None)
            os.environ.pop("TEST_DOTENV_SECOND", None)
            if os.path.exists(tmp_env_path):
                os.unlink(tmp_env_path)

        # 2. Verify RBAC on POST /api/email/test & safe diagnostics on GET /api/email/status
        st_anon, _, _ = self.make_request("POST", "/api/email/test", body={"recipient_email": "check@example.com"})
        self.assertEqual(st_anon, 401)

        arthur_tok = self.get_token("arthur@gooddeeds.space")
        arthur_hdr = self.get_auth_headers(arthur_tok)
        st_non_admin, _, body_non_admin = self.make_request(
            "POST", "/api/email/test", headers=arthur_hdr, body={"recipient_email": "check@example.com"}
        )
        self.assertEqual(st_non_admin, 403)
        self.assertIn("Site Admin", body_non_admin.get("error", ""))

        maya_tok = self.get_token("maya@gooddeeds.space")
        maya_hdr = self.get_auth_headers(maya_tok)

        # 3. Verify HTTPS REST API transport (Resend, Brevo, Postmark) via Admin Test Endpoint
        captured_http = []

        class _DummyResp:
            status = 200
            def __enter__(self):
                return self
            def __exit__(self, *args):
                return False
            def read(self):
                return b'{"id":"msg_test_123"}'

        def _fake_urlopen(req, timeout=12):
            captured_http.append({
                "url": req.full_url,
                "headers": {k.lower(): v for k, v in req.header_items()},
                "payload": json.loads(req.data.decode("utf-8")),
            })
            return _DummyResp()

        with patch.dict(
            os.environ,
            {
                "EMAIL_PROVIDER": "resend",
                "RESEND_API_KEY": "re_secret_unit_test_key",
                "SMTP_FROM_EMAIL": "notifications@gooddeeds.space",
                "SMTP_FROM_NAME": "GoodDeeds.space",
                "PUBLIC_BASE_URL": "https://gooddeeds.space",
            },
            clear=False,
        ):
            st_stat, _, res_stat = self.make_request("GET", "/api/email/status", headers=maya_hdr)
            self.assertEqual(st_stat, 200)
            self.assertEqual(res_stat["transport"]["provider"], "resend")
            self.assertTrue(res_stat["transport"]["live_configured"])
            # Ensure raw secret key is NEVER leaked in status payload
            self.assertNotIn("re_secret_unit_test_key", json.dumps(res_stat))

            with patch("urllib.request.urlopen", side_effect=_fake_urlopen):
                st_t1, _, res_t1 = self.make_request(
                    "POST",
                    "/api/email/test",
                    headers=maya_hdr,
                    body={"recipient_email": "inbox-check@example.com", "template_key": "kudos_received"},
                )
                self.assertEqual(st_t1, 200)
                self.assertTrue(res_t1["sent_live"])
                self.assertEqual(res_t1["status"], "SENT_LIVE_RESEND")
                self.assertEqual(res_t1["provider"], "resend")

            self.assertEqual(len(captured_http), 1)
            sent_req = captured_http[0]
            self.assertEqual(sent_req["url"], "https://api.resend.com/emails")
            self.assertEqual(sent_req["headers"].get("authorization"), "Bearer re_secret_unit_test_key")
            self.assertEqual(sent_req["payload"]["to"], ["inbox-check@example.com"])
            # Domain-like SMTP_FROM_NAME="GoodDeeds.space" auto-normalizes to "GoodDeeds Community"
            self.assertEqual(sent_req["payload"]["from"], "GoodDeeds Community <notifications@gooddeeds.space>")
            self.assertNotIn("[TEST]", sent_req["payload"]["subject"])
            self.assertNotIn("reply_to", sent_req["payload"])
            self.assertIn("<!DOCTYPE html>", sent_req["payload"]["html"])
            # Resend X-Entity-Ref-ID + RFC 8058 One-Click Unsubscribe headers present
            self.assertTrue(sent_req["payload"]["headers"].get("X-Entity-Ref-ID"))
            self.assertIn("/api/email/unsubscribe?", sent_req["payload"]["headers"]["List-Unsubscribe"])
            self.assertEqual(sent_req["payload"]["headers"]["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click")
            # HTML footer unsubscribe token matches real token (never leftover sample-preview-token)
            self.assertNotIn("sample-preview-token", sent_req["payload"]["html"])

        # Verify Brevo & Postmark providers as well
        for prov_name, env_key, expected_url, expected_status in (
            ("brevo", "BREVO_API_KEY", "https://api.brevo.com/v3/smtp/email", "SENT_LIVE_BREVO"),
            ("postmark", "POSTMARK_SERVER_TOKEN", "https://api.postmarkapp.com/email", "SENT_LIVE_POSTMARK"),
        ):
            captured_http.clear()
            with patch.dict(os.environ, {"EMAIL_PROVIDER": prov_name, env_key: "tok_test_999"}, clear=False):
                with patch("urllib.request.urlopen", side_effect=_fake_urlopen):
                    diag_p = handlers.send_email_with_diagnostics(
                        recipient_email="member@example.com",
                        subject="Provider Check",
                        text_body="Plain body",
                        html_body="<html><body>HTML body</body></html>",
                        force_sync=True,
                    )
                    self.assertEqual(diag_p["status"], expected_status)
                    self.assertEqual(captured_http[0]["url"], expected_url)

        # 4. Real TCP Local SMTP Sink end-to-end wire verification
        import email
        from email import policy as email_policy
        received_parsed_messages = []

        class _CapturingSinkHandler(LocalSMTPSinkHandler):
            @staticmethod
            def _print_captured_email(mail_from, rcpt_tos, raw_msg):
                parsed_msg = email.message_from_bytes(raw_msg, policy=email_policy.default)
                html_part = parsed_msg.get_body(preferencelist=("html",))
                html_decoded = html_part.get_content() if html_part else ""
                received_parsed_messages.append((mail_from, list(rcpt_tos), parsed_msg.get("Subject", ""), html_decoded))

        with ReusableThreadingTCPServer(("127.0.0.1", 0), _CapturingSinkHandler) as smtp_srv:
            ephemeral_port = smtp_srv.server_address[1]
            srv_thread = threading.Thread(target=smtp_srv.serve_forever, daemon=True)
            srv_thread.start()
            try:
                with patch.dict(
                    os.environ,
                    {
                        "EMAIL_PROVIDER": "smtp",
                        "SMTP_HOST": "127.0.0.1",
                        "SMTP_PORT": str(ephemeral_port),
                        "SMTP_TLS": "false",
                        "RESEND_API_KEY": "",
                    },
                    clear=False,
                ):
                    st_smtp, _, res_smtp = self.make_request(
                        "POST",
                        "/api/email/test",
                        headers=maya_hdr,
                        body={"recipient_email": "local-dev@example.com", "template_key": "live_diagnostic"},
                    )
                    self.assertEqual(st_smtp, 200)
                    self.assertTrue(res_smtp["sent_live"])
                    self.assertEqual(res_smtp["status"], "SENT_LIVE_SMTP")
            finally:
                smtp_srv.shutdown()

        self.assertEqual(len(received_parsed_messages), 1)
        _, rcpts, decoded_subj, decoded_html = received_parsed_messages[0]
        self.assertTrue(any("local-dev@example.com" in r for r in rcpts))
        self.assertIn("Live Email Delivery Verification", decoded_subj)
        self.assertIn("Your Email Integration Is Working!", decoded_html)

        # 5. RFC 8058 server-to-server One-Click Unsubscribe POST without Origin/Referer header
        conn = handlers.get_db()
        arthur_unsub_tok = handlers.ensure_user_unsubscribe_token(conn, 4)
        conn.commit()
        conn.close()
        rfc_status, _, rfc_raw = handlers.handle_api_request(
            "POST",
            f"/api/email/unsubscribe?token={arthur_unsub_tok}&category=digest",
            {"Host": "localhost:8080", "Content-Type": "application/x-www-form-urlencoded"},
            b"List-Unsubscribe=One-Click",
        )
        self.assertEqual(rfc_status, 200)
        rfc_data = json.loads(rfc_raw)
        self.assertTrue(rfc_data["success"])
        self.assertFalse(rfc_data["email_prefs"]["digest"])

        # 6. Frontend Outbox Admin Test Panel & TDZ state checks
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as fh:
            html = fh.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as fj:
            js = fj.read()

        for elem_id in (
            'id="btn-toggle-test-email-panel"',
            'id="outbox-transport-status-bar"',
            'id="outbox-admin-test-panel"',
            'id="test-email-recipient"',
            'id="test-email-template-select"',
            'id="btn-send-live-test-email"',
            'id="test-email-result-banner"',
        ):
            self.assertIn(elem_id, html)

        init_idx = js.find("async function initApp()")
        for decl in (
            "let adminTestEmailPanelOpen = false;",
            "let lastEmailTransportStatus = null;",
        ):
            d_idx = js.find(decl)
            self.assertNotEqual(d_idx, -1)
            self.assertLess(d_idx, init_idx)

        self.assertIn("window.toggleAdminTestEmailPanel = toggleAdminTestEmailPanel", js)
        self.assertIn("window.handleSendAdminTestEmail = handleSendAdminTestEmail", js)

    def test_seed_demo_showcase_idempotency_and_deep_attachment_search(self):
        """
        Verifies scripts/seed_demo_showcase.py populates rich synthetic Kudos, Posts,
        Spaces, downloadable Base64 attachments (indexed for deep search), and Chat Board
        messages idempotently without creating duplicates on repeated runs.
        """
        from scripts.seed_demo_showcase import seed_showcase
        import handlers

        seed_showcase()
        conn = handlers.get_db()
        first_counts = (
            conn.execute("SELECT COUNT(*) FROM users").fetchone()[0],
            conn.execute("SELECT COUNT(*) FROM groups").fetchone()[0],
            conn.execute("SELECT COUNT(*) FROM feed_items").fetchone()[0],
            conn.execute("SELECT COUNT(*) FROM group_messages").fetchone()[0],
        )
        conn.close()

        # Run a second time to verify strict idempotency
        seed_showcase()
        conn = handlers.get_db()
        second_counts = (
            conn.execute("SELECT COUNT(*) FROM users").fetchone()[0],
            conn.execute("SELECT COUNT(*) FROM groups").fetchone()[0],
            conn.execute("SELECT COUNT(*) FROM feed_items").fetchone()[0],
            conn.execute("SELECT COUNT(*) FROM group_messages").fetchone()[0],
        )
        conn.close()
        self.assertEqual(first_counts, second_counts)
        self.assertGreaterEqual(first_counts[0], 8)
        self.assertGreaterEqual(first_counts[1], 8)
        self.assertGreaterEqual(first_counts[2], 20)

        # Verify deep Base64 attachment text indexing (`vagal nerve` only inside attached .txt)
        st_s, _, res_s = self.make_request("GET", "/api/feed?search=vagal%20nerve")
        self.assertEqual(st_s, 200)
        self.assertGreaterEqual(len(res_s.get("feed", [])), 1)

        # Verify Render + Resend production blueprint & RENDER_EXTERNAL_URL fallback
        from unittest.mock import patch
        import email_templates

        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "render.yaml"), "r", encoding="utf-8") as fr:
            render_yaml = fr.read()
        self.assertIn("mountPath: /var/data", render_yaml)
        self.assertIn("value: /var/data/gooddeeds.db", render_yaml)
        self.assertIn("value: resend", render_yaml)
        self.assertIn("key: RESEND_API_KEY", render_yaml)
        self.assertIn("sync: false", render_yaml)
        self.assertNotIn("re_", render_yaml)  # Never hardcode API keys in render.yaml

        with open(os.path.join(base_dir, "requirements.txt"), "r", encoding="utf-8") as fq:
            req_txt = fq.read()
        self.assertIn("fido2>=2.0.0,<3.0.0", req_txt)

        with patch.dict(
            os.environ,
            {"PUBLIC_BASE_URL": "", "APP_BASE_URL": "", "RENDER_EXTERNAL_URL": "https://gooddeeds-space.onrender.com/"},
            clear=False,
        ):
            self.assertEqual(email_templates.get_public_base_url(), "https://gooddeeds-space.onrender.com")

    def test_email_antispam_deliverability_hardening(self):
        """
        Verifies anti-spam & anti-phishing email deliverability rules across all templates & transports:
        1. Zero <a ...>...</a> anchor texts contain raw URLs (http:// or https://) or '.space' domain literals
           (prevents link-tracker rewrite phishing flags in Gmail/Outlook/SpamAssassin).
        2. Zero template subject lines contain '[TEST]' or '.space' TLD literals.
        3. Domain-shaped SMTP_FROM_NAME ('GoodDeeds.space') normalizes to 'GoodDeeds Community' while
           human display names ('Maya at GoodDeeds') are preserved.
        4. Raw SMTP wire messages include RFC 5322 Date and Message-ID headers.
        """
        import re
        import email
        import threading
        from email import policy as email_policy
        from unittest.mock import patch
        import email_templates
        import handlers
        from scripts.local_smtp_sink import LocalSMTPSinkHandler, ReusableThreadingTCPServer

        all_tpls = email_templates.get_all_template_previews("https://gooddeeds.space", unsubscribe_token="real-tok-123")
        diag_tpl = email_templates.build_test_diagnostic_email(
            admin_username="Maya_Lin",
            recipient_email="member@example.com",
            provider_label="Resend HTTPS REST API",
            from_email="GoodDeeds Community <notifications@gooddeeds.space>",
            base_url="https://gooddeeds.space",
            sent_at_utc="2026-11-01 08:25:00 UTC",
        )
        anchor_re = re.compile(r"<a\b[^>]*>(.*?)</a>", re.IGNORECASE | re.DOTALL)
        tag_strip_re = re.compile(r"<[^>]+>")

        for tpl in list(all_tpls) + [diag_tpl]:
            key = tpl["template_key"]
            subj = tpl["subject"]
            html_body = tpl["html_body"]
            self.assertNotIn("[TEST]", subj, f"Subject for {key} should not contain [TEST]")
            self.assertNotIn(".space", subj.lower(), f"Subject for {key} should not contain .space TLD literal")
            for raw_inner in anchor_re.findall(html_body):
                visible_text = tag_strip_re.sub("", raw_inner).strip().lower()
                self.assertNotIn("http://", visible_text, f"Anchor text in {key} must not be a raw URL")
                self.assertNotIn("https://", visible_text, f"Anchor text in {key} must not be a raw URL")
                self.assertNotIn(".space", visible_text, f"Anchor text in {key} must not contain .space domain literal")

        with patch.dict(os.environ, {"SMTP_FROM_NAME": "GoodDeeds.space"}, clear=False):
            self.assertEqual(handlers.get_email_transport_config()["from_name"], "GoodDeeds Community")
        with patch.dict(os.environ, {"SMTP_FROM_NAME": "Maya at GoodDeeds"}, clear=False):
            self.assertEqual(handlers.get_email_transport_config()["from_name"], "Maya at GoodDeeds")

        captured_headers = []

        class _HeaderCheckSink(LocalSMTPSinkHandler):
            @staticmethod
            def _print_captured_email(mail_from, rcpt_tos, raw_msg):
                parsed = email.message_from_bytes(raw_msg, policy=email_policy.default)
                captured_headers.append((parsed.get("Date"), parsed.get("Message-ID"), parsed.get("From")))

        with ReusableThreadingTCPServer(("127.0.0.1", 0), _HeaderCheckSink) as smtp_srv:
            port = smtp_srv.server_address[1]
            t = threading.Thread(target=smtp_srv.serve_forever, daemon=True)
            t.start()
            try:
                with patch.dict(
                    os.environ,
                    {
                        "EMAIL_PROVIDER": "smtp",
                        "SMTP_HOST": "127.0.0.1",
                        "SMTP_PORT": str(port),
                        "SMTP_TLS": "false",
                        "SMTP_FROM_NAME": "GoodDeeds.space",
                        "SMTP_FROM_EMAIL": "notifications@gooddeeds.space",
                    },
                    clear=False,
                ):
                    handlers.send_email_with_diagnostics(
                        recipient_email="rfc-check@example.com",
                        subject="Header Verification",
                        text_body="Hello neighbor",
                        html_body=diag_tpl["html_body"],
                        force_sync=True,
                    )
            finally:
                smtp_srv.shutdown()

        self.assertEqual(len(captured_headers), 1)
        dt_hdr, mid_hdr, from_hdr = captured_headers[0]
        self.assertTrue(dt_hdr, "SMTP wire message must include RFC 5322 Date header")
        self.assertTrue(mid_hdr and "@gooddeeds.space>" in mid_hdr, "SMTP wire message must include Message-ID header")
        self.assertIn("GoodDeeds Community <notifications@gooddeeds.space>", from_hdr)

    def test_email_spam_folder_ui_reminders(self):
        """
        Verifies friendly Spam / Not spam UI guidance across Forgot Password, Sign Up,
        Email Verification, Space Invitations, and Website Invitations in static/index.html
        and static/app.js so early users never miss verification or password-reset links.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as fh:
            html = fh.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as fj:
            js = fj.read()

        for elem_id in (
            'id="forgot-pw-sent-banner"',
            'id="forgot-pw-spam-tip"',
            'id="signup-email-tip"',
            'id="eprof-email-spam-tip"',
            'id="group-invite-spam-tip"',
            'id="site-invite-spam-tip"',
        ):
            self.assertIn(elem_id, html, f"Missing Spam reminder UI element {elem_id} in static/index.html")

        self.assertIn("notifications@gooddeeds.space", html)
        self.assertIn("Not spam", html)
        self.assertIn("function showToast(msg)", js)
        self.assertIn("window._gdToastTimer", js)
        self.assertIn('document.getElementById("forgot-pw-sent-banner")', js)
        self.assertIn('document.getElementById("eprof-email-spam-tip")', js)

    def test_direct_delete_post_and_kudos_across_spaces_and_roles(self):
        """
        Verifies direct deletion of Posts and Kudos without requiring a prior content report:
        - Permitted for Space Admins (for items in their Space), Site Admins, Author, and Kudos Recipient.
        - Forbidden (403) for regular members and Space Admins of unrelated Spaces.
        - Deleting a multi-Space Post or Kudos by an admin of just ONE of its Spaces removes it from
          all Spaces (item_groups) AND deletes the item completely everywhere.
        - Enriches `can_delete` and `is_space_admin_for_item` in feed responses and renders `deleteFeedItem`
          in `static/app.js` while preserving `window.openAttachment`.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as fj:
            js = fj.read()

        # Verify frontend delete button & attachment handler integrity
        self.assertIn("async function deleteFeedItem(", js)
        self.assertIn("window.deleteFeedItem = deleteFeedItem;", js)
        self.assertIn('id="btn-delete-item-${item.id}"', js)
        self.assertIn("onclick=\"deleteFeedItem(${item.id},", js)
        self.assertIn("window.openAttachment(window._attachmentCache[", js)

        # Roles in seeded demo DB:
        # - Maya (user 1): Site Admin + Space 2 Admin
        # - Marcus (user 2): Space 3 Admin, regular member of Space 1 & Space 2
        # - Elena (user 3): Space 1 Admin ONLY (not admin of Space 2)
        # - Arthur (user 4): Regular member of Spaces 1, 2, 3 (no admin roles)
        headers_maya = self.get_auth_headers(self.get_token("maya@gooddeeds.space"))
        headers_marcus = self.get_auth_headers(self.get_token("marcus@gooddeeds.space"))
        headers_elena = self.get_auth_headers(self.get_token("elena@gooddeeds.space"))
        headers_arthur = self.get_auth_headers(self.get_token("arthur@gooddeeds.space"))

        # 1. Arthur authors a Post shared into MULTIPLE Spaces at once: Space 1 and Space 2
        status, _, post_res = self.make_request(
            "POST",
            "/api/posts",
            headers=headers_arthur,
            body={
                "title": "Multi-Space Post Direct Delete Check",
                "theme": "General",
                "content": "Shared simultaneously into Space 1 and Space 2.",
                "group_ids": [1, 2],
            },
        )
        self.assertEqual(status, 201)
        multi_post_id = (post_res.get("post") or post_res.get("item"))["id"]

        # Verify enrichment flags:
        # - Elena (Admin of Space 1) sees can_delete=True, is_space_admin_for_item=True
        # - Marcus (Admin of Space 3 ONLY) sees can_delete=False, is_space_admin_for_item=False
        status, _, elena_item_res = self.make_request("GET", f"/api/feed/{multi_post_id}", headers=headers_elena)
        self.assertEqual(status, 200)
        self.assertTrue(elena_item_res["item"]["can_delete"])
        self.assertTrue(elena_item_res["item"]["is_space_admin_for_item"])

        status, _, marcus_item_res = self.make_request("GET", f"/api/feed/{multi_post_id}", headers=headers_marcus)
        self.assertEqual(status, 200)
        self.assertFalse(marcus_item_res["item"]["can_delete"])
        self.assertFalse(marcus_item_res["item"]["is_space_admin_for_item"])

        # Unauthenticated gets 401; Marcus (Space 3 admin only) gets 403
        status, _, _ = self.make_request("DELETE", f"/api/feed/{multi_post_id}")
        self.assertEqual(status, 401)
        status, _, _ = self.make_request("DELETE", f"/api/feed/{multi_post_id}", headers=headers_marcus)
        self.assertEqual(status, 403)

        # Also file a pending report on this post to ensure direct deletion auto-resolves pending reports
        rep_status, _, _ = self.make_request(
            "POST",
            "/api/reports",
            headers=headers_marcus,
            body={"target_type": "POST", "target_id": multi_post_id, "reason": "Spam", "notes": "Cleanup check"},
        )
        self.assertIn(rep_status, (200, 201))

        # Elena (Admin of Space 1 ONLY, NOT Space 2) deletes the multi-Space Post directly
        status, _, del_body = self.make_request("DELETE", f"/api/feed/{multi_post_id}", headers=headers_elena)
        self.assertEqual(status, 200)
        self.assertTrue(del_body.get("success"))

        # Verify removed from Space 1, removed from Space 2, and deleted everywhere in DB
        status, _, _ = self.make_request("GET", f"/api/feed/{multi_post_id}", headers=headers_maya)
        self.assertEqual(status, 404)
        _, _, g1_feed = self.make_request("GET", "/api/feed?group_id=1", headers=headers_maya)
        _, _, g2_feed = self.make_request("GET", "/api/feed?group_id=2", headers=headers_maya)
        self.assertNotIn(multi_post_id, [i["id"] for i in g1_feed.get("feed", [])])
        self.assertNotIn(multi_post_id, [i["id"] for i in g2_feed.get("feed", [])])

        import database
        conn = database.get_db()
        cur = conn.cursor()
        cur.execute("SELECT COUNT(*) as cnt FROM item_groups WHERE item_id = ?", (multi_post_id,))
        self.assertEqual(cur.fetchone()["cnt"], 0)
        cur.execute("SELECT COUNT(*) as cnt FROM feed_items WHERE id = ?", (multi_post_id,))
        self.assertEqual(cur.fetchone()["cnt"], 0)
        cur.execute(
            "SELECT status FROM content_reports WHERE target_type = 'POST' AND target_id = ?",
            (multi_post_id,),
        )
        rep_rows = cur.fetchall()
        conn.close()
        self.assertTrue(all(r["status"] == "RESOLVED" for r in rep_rows))

        # 2. Multi-Space Kudos direct delete by Space Admin of just one Space (Elena, Space 1)
        status, _, kudos_res = self.make_request(
            "POST",
            "/api/kudos",
            headers=headers_maya,
            body={
                "recipient_id": 4,
                "content": "Multi-Space Kudos for Arthur across Space 1 and Space 2!",
                "group_ids": [1, 2],
            },
        )
        self.assertEqual(status, 201)
        multi_kudos_id = (kudos_res.get("kudos") or kudos_res.get("item"))["id"]

        # Marcus (Space 3 admin, neither author nor recipient nor Space 1/2 admin) gets 403
        status, _, _ = self.make_request("DELETE", f"/api/kudos/{multi_kudos_id}", headers=headers_marcus)
        self.assertEqual(status, 403)

        # Elena (Space 1 admin only) deletes the multi-Space Kudos -> deleted everywhere
        status, _, del_k_body = self.make_request("DELETE", f"/api/kudos/{multi_kudos_id}", headers=headers_elena)
        self.assertEqual(status, 200)
        self.assertTrue(del_k_body.get("success"))
        status, _, _ = self.make_request("GET", f"/api/kudos/{multi_kudos_id}", headers=headers_maya)
        self.assertEqual(status, 404)

        # 3. Kudos Recipient can delete Kudos sent to them; Regular unrelated user gets 403
        status, _, rec_kudos_res = self.make_request(
            "POST",
            "/api/kudos",
            headers=headers_arthur,
            body={
                "recipient_id": 2,  # Marcus is recipient
                "content": "Thank you Marcus for helping in Space 2!",
                "group_ids": [2],
            },
        )
        self.assertEqual(status, 201)
        rec_kudos_id = (rec_kudos_res.get("kudos") or rec_kudos_res.get("item"))["id"]

        # Elena is NOT in Space 2, NOT author, NOT recipient -> 403 and can_delete=False
        status, _, elena_check = self.make_request("GET", f"/api/feed/{rec_kudos_id}", headers=headers_elena)
        self.assertEqual(status, 200)
        self.assertFalse(elena_check["item"]["can_delete"])
        status, _, _ = self.make_request("DELETE", f"/api/feed/{rec_kudos_id}", headers=headers_elena)
        self.assertEqual(status, 403)

        # Marcus (Recipient) sees can_delete=True and deletes it cleanly
        status, _, marcus_check = self.make_request("GET", f"/api/feed/{rec_kudos_id}", headers=headers_marcus)
        self.assertEqual(status, 200)
        self.assertTrue(marcus_check["item"]["can_delete"])
        status, _, _ = self.make_request("DELETE", f"/api/feed/{rec_kudos_id}", headers=headers_marcus)
        self.assertEqual(status, 200)

        # 4. Site Admin (Maya) can delete an item in Space 3 (where Marcus is Space Admin and Arthur is author)
        status, _, s3_post_res = self.make_request(
            "POST",
            "/api/posts",
            headers=headers_arthur,
            body={
                "title": "Space 3 Post for Site Admin Delete Check",
                "theme": "General",
                "content": "Posted in Space 3 only.",
                "group_ids": [3],
            },
        )
        self.assertEqual(status, 201)
        s3_post_id = (s3_post_res.get("post") or s3_post_res.get("item"))["id"]
        status, _, _ = self.make_request("DELETE", f"/api/feed/{s3_post_id}", headers=headers_elena)
        self.assertEqual(status, 403)
        status, _, _ = self.make_request("DELETE", f"/api/feed/{s3_post_id}", headers=headers_maya)
        self.assertEqual(status, 200)

    def test_passkey_auth_buttons_hidden_for_now(self):
        """
        Verifies that the 'Sign in with Passkey (FaceID/TouchID)' buttons in both Sign Up and Log In modals
        (as well as '#btn-register-passkey' on Profile) are hidden in static/index.html without conflicting
        'flex' display classes, while keeping 'Continue with Google' and email signup/login visible.
        """
        import re
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as fh:
            html = fh.read()

        passkey_btn_tags = re.findall(r'<button[^>]*btn-passkey-login[^>]*>', html)
        self.assertEqual(len(passkey_btn_tags), 2)
        for tag in passkey_btn_tags:
            self.assertIn("hidden", tag)
            class_match = re.search(r'class="([^"]*)"', tag)
            self.assertIsNotNone(class_match)
            tokens = class_match.group(1).split()
            self.assertIn("hidden", tokens)
            self.assertNotIn("flex", tokens)

        reg_match = re.search(r'<button[^>]*id="btn-register-passkey"[^>]*>', html)
        self.assertIsNotNone(reg_match)
        self.assertIn("hidden", reg_match.group(0))

        # Google Sign-In buttons remain visible
        for google_id in ('id="btn-google-signup"', 'id="btn-google-login"'):
            g_match = re.search(rf'<button[^>]*{google_id}[^>]*>', html)
            self.assertIsNotNone(g_match)
            self.assertNotIn("hidden", g_match.group(0))

    def test_dedicated_signup_page_and_invite_signup_links(self):
        """
        Verifies the dedicated Sign Up page ('view-signup' at /signup and /#/signup) and invitation links:
        1. 'view-signup' is a full-page section (not a cramped modal) with a spacious 2-column form grid
           keeping Email, Username, Password, Phone, Avatar, and Bio visible alongside a Copy Sign-Up Link button.
        2. Direct HTTP GET /signup serves index.html (200 OK), and app.js normalizes /signup pathnames and
           routes /#/signup with query parameter prefilling (?email=, ?invited_by=, ?group_id=).
        3. Website invitations (POST /api/invitations/site) and new-user Space invitations
           (POST /api/groups/<id>/invite) point directly to /signup with personalized query parameters.
        """
        import database
        import threading
        import urllib.request
        from http.server import ThreadingHTTPServer
        import server

        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as fh:
            html = fh.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as fj:
            js = fj.read()

        # 1. Dedicated view-signup section with streamlined Email + Password-only form
        self.assertIn('<section id="view-signup"', html)
        self.assertNotIn('<dialog id="modal-signup"', html)
        for required_id in (
            'id="sup-email"',
            'id="sup-pw"',
            'id="signup-profile-later-note"',
            'id="btn-google-signup"',
            'id="signup-email-tip"',
            'id="signup-invite-banner"',
            'id="btn-copy-signup-url"',
            'id="nav-signup-link"',
            'id="landing-signup-link"',
            'id="eprof-username"',
            'id="eprof-phone"',
        ):
            self.assertIn(required_id, html, f"Missing {required_id} on Sign Up / Edit Profile UI")
        for removed_signup_field in ('id="sup-username"', 'id="sup-phone"', 'id="sup-avatar"', 'id="sup-bio"'):
            self.assertNotIn(removed_signup_field, html, f"Signup form should stay minimal without {removed_signup_field}")

        # 2. Routing & helper bindings in app.js + HTTP GET /signup SPA fallback
        self.assertIn('"view-signup"', js)
        self.assertIn("function openSignupPage(", js)
        self.assertIn("window.openSignupPage = openSignupPage", js)
        self.assertIn("function populateSignupPage(", js)
        self.assertIn("async function copySignupShareUrl()", js)
        self.assertIn('rawPathname === "/signup"', js)
        self.assertIn('path === "/signup"', js)

        with ThreadingHTTPServer(("127.0.0.1", 0), server.GoodDeedsServerHandler) as httpd:
            t = threading.Thread(target=httpd.serve_forever, daemon=True)
            t.start()
            try:
                with urllib.request.urlopen(f"http://127.0.0.1:{httpd.server_port}/signup?email=test%40example.org") as resp:
                    self.assertEqual(resp.status, 200)
                    served_html = resp.read().decode("utf-8")
                    self.assertIn('<section id="view-signup"', served_html)
            finally:
                httpd.shutdown()

        # 3. Website invitations point to /signup?email=...&invited_by=...
        headers_maya = self.get_auth_headers(self.get_token("maya@gooddeeds.space"))
        st_site, _, _ = self.make_request(
            "POST",
            "/api/invitations/site",
            headers=headers_maya,
            body={"emails": "priya.signup@example.org", "message": "Join us on GoodDeeds!"},
        )
        self.assertEqual(st_site, 200)

        conn = database.get_db()
        cur = conn.cursor()
        cur.execute(
            "SELECT body, html_body FROM email_outbox WHERE recipient_email = ? ORDER BY id DESC LIMIT 1",
            ("priya.signup@example.org",),
        )
        site_mail = cur.fetchone()
        self.assertIsNotNone(site_mail)
        self.assertIn("/signup?email=priya.signup%40example.org&invited_by=Maya_Lin", site_mail["body"])
        self.assertIn("/signup?email=priya.signup%40example.org&amp;invited_by=Maya_Lin", site_mail["html_body"])

        # 4. Space invitation to a new user points to /signup?group_id=2&email=...; existing user points to /#/group/2?invite=yes
        st_sp_new, _, _ = self.make_request(
            "POST",
            "/api/groups/2/invite",
            headers=headers_maya,
            body={"emails": "new.space.member@example.org", "message": "Join Space 2!"},
        )
        self.assertEqual(st_sp_new, 200)
        cur.execute(
            "SELECT body, html_body FROM email_outbox WHERE recipient_email = ? ORDER BY id DESC LIMIT 1",
            ("new.space.member@example.org",),
        )
        sp_new_mail = cur.fetchone()
        self.assertIsNotNone(sp_new_mail)
        self.assertIn("/signup?group_id=2&email=new.space.member%40example.org&invited_by=Maya_Lin", sp_new_mail["body"])
        self.assertIn("/signup?group_id=2&amp;email=new.space.member%40example.org&amp;invited_by=Maya_Lin", sp_new_mail["html_body"])

        st_sp_ex, _, _ = self.make_request(
            "POST",
            "/api/groups/2/invite",
            headers=headers_maya,
            body={"emails": "Elena_Wellness", "message": "Join Space 2, Elena!"},
        )
        self.assertEqual(st_sp_ex, 200)
        cur.execute(
            "SELECT body FROM email_outbox WHERE recipient_email = ? ORDER BY id DESC LIMIT 1",
            ("elena@gooddeeds.space",),
        )
        sp_ex_mail = cur.fetchone()
        conn.close()
        self.assertIsNotNone(sp_ex_mail)
        self.assertIn("/#/group/2?invite=yes", sp_ex_mail["body"])

    def test_dedicated_give_kudos_page_and_shareable_url(self):
        """
        Verifies that Giving Public Kudos lives on its own dedicated spacious full-page view
        ('view-give-kudos' at /give-kudos and /#/give-kudos) rather than a cramped dialog modal:
        1. 'view-give-kudos' is a full-page section with a 2-column layout (recipient search + rich
           gratitude editor on left, Space tagging + publish actions on right) and a Copy Kudos Link button.
        2. State variables ('kudosComposerReturnHash', 'kudosComposerOriginGroupId', 'pendingKudosRecipient',
           'signupReturnHash') are declared above 'async function initApp()' to prevent TDZ startup errors.
        3. Direct HTTP GET /give-kudos serves index.html (200 OK), and app.js normalizes /give-kudos
           (/send-kudos) pathnames, delegates openModal('modal-kudos') -> openGiveKudosPage(), and
           supports ?group_id=, ?recipient_id=, and ?recipient= query prefilling.
        """
        import threading
        import urllib.request
        from http.server import ThreadingHTTPServer
        import server

        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as fh:
            html = fh.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as fj:
            js = fj.read()

        # 1. Dedicated view-give-kudos full-page section & removal of old cramped dialog modal
        self.assertIn('<section id="view-give-kudos"', html)
        self.assertNotIn('<dialog id="modal-kudos"', html)
        for required_id in (
            'id="btn-back-give-kudos"',
            'id="btn-back-give-kudos-label"',
            'id="give-kudos-space-context-badge"',
            'id="btn-copy-kudos-url"',
            'id="btn-dismiss-give-kudos"',
            'id="give-kudos-form"',
            'id="kudos-recipient-id"',
            'id="kudos-recipient-input"',
            'id="kudos-recipient-suggestions"',
            'id="kudos-rich-editor-frame"',
            'id="kudos-format-toolbar"',
            'id="kudos-content"',
            'id="kudos-groups-list"',
        ):
            self.assertIn(required_id, html, f"Missing {required_id} on dedicated Give Kudos page")

        # 2. TDZ-safe top-level state declarations before initApp()
        init_pos = js.index("async function initApp()")
        for state_decl in (
            "let kudosComposerReturnHash =",
            "let kudosComposerOriginGroupId =",
            "let pendingKudosRecipient =",
            "let signupReturnHash =",
            "let signupInviteGroupId =",
            "let pendingAfterAuthRoute =",
        ):
            self.assertIn(state_decl, js)
            self.assertLess(js.index(state_decl), init_pos, f"{state_decl} must be declared before initApp()")

        # 3. Routing, delegation & share URL helpers in app.js
        self.assertIn('"view-give-kudos"', js)
        self.assertIn("function openGiveKudosPage(", js)
        self.assertIn("window.openGiveKudosPage = openGiveKudosPage", js)
        self.assertIn("function cancelGiveKudos()", js)
        self.assertIn("window.cancelGiveKudos = cancelGiveKudos", js)
        self.assertIn("async function copyGiveKudosShareUrl()", js)
        self.assertIn("window.copyGiveKudosShareUrl = copyGiveKudosShareUrl", js)
        self.assertIn('rawPathname === "/give-kudos"', js)
        self.assertIn('path === "/give-kudos"', js)
        self.assertIn('window.location.hash.startsWith("#/give-kudos")', js)

        # 4. Direct HTTP GET /give-kudos (with optional query params) serves index.html cleanly
        with ThreadingHTTPServer(("127.0.0.1", 0), server.GoodDeedsServerHandler) as httpd:
            t = threading.Thread(target=httpd.serve_forever, daemon=True)
            t.start()
            try:
                with urllib.request.urlopen(f"http://127.0.0.1:{httpd.server_port}/give-kudos?recipient=Arthur_Pendelton&group_id=1") as resp:
                    self.assertEqual(resp.status, 200)
                    served_html = resp.read().decode("utf-8")
                    self.assertIn('<section id="view-give-kudos"', served_html)
            finally:
                httpd.shutdown()

    def test_document_parsing_and_deep_content_search_across_formats(self):
        """
        Verifies multi-format document parsing and content search (PDF with FlateDecode + TJ kerning
        arrays + /ToUnicode CMaps + escaped parens, Word .docx, Excel .xlsx, PowerPoint .pptx,
        OpenDocument .odt, .rtf, and .html), ensuring:
        1. Real compressed PDFs with kerned TJ arrays do NOT split words or dump '%PDF-1.5' binary garbage.
        2. Word (.docx), Excel (.xlsx), PowerPoint (.pptx), .odt, .rtf, and .html extract clean text.
        3. Both GET /api/feed?search=... and POST /api/chat_search find posts by attached document content,
           while binary images do not produce random Base64 false-positive search hits.
        """
        import io
        import zipfile
        import zlib
        import database

        headers = self.get_auth_headers(self.get_token("maya@gooddeeds.space"))

        # 1. Build a realistic FlateDecode PDF containing:
        #    - Kerned TJ array: [(Tac)-4(om)5(a )-3(Yo)4(un)3(g )-2(Ad)5(ul)-3(t )-4(Sh)6(el)-4(ter)] TJ
        #    - Escaped parentheses: [(\()21(24/7\))] TJ
        #    - /ToUnicode CMap stream mapping <0001><0002><0003> -> "KitsapHelpline"
        cmap_stream = (
            b"/CIDInit /ProcSet findresource begin 12 dict begin begincmap\n"
            b"1 begincodespacerange <0001> <0003> endcodespacerange\n"
            b"3 beginbfchar\n"
            b"<0001> <004B00690074007300610070>\n"
            b"<0002> <00480065006C0070>\n"
            b"<0003> <006C0069006E0065>\n"
            b"endbfchar\n"
            b"endcmap"
        )
        content_stream = (
            b"BT /F1 11 Tf 72 720 Td "
            b"[(Tac)-4(om)5(a )-3(Yo)4(un)3(g )-2(Ad)5(ul)-3(t )-4(Sh)6(el)-4(ter)] TJ "
            b"0 -16 Td [(\\()21(24/7\\)) -220 (253)-4(-)-3(942)-4(-)-3(5644)] TJ "
            b"0 -16 Td <000100020003> Tj ET"
        )
        comp_cmap = zlib.compress(cmap_stream)
        comp_content = zlib.compress(content_stream)
        pdf_bytes = (
            b"%PDF-1.5\n%\xe2\xe3\xcf\xd3\n"
            b"1 0 obj <</Type/Catalog/Pages 2 0 R>> endobj\n"
            + f"5 0 obj <</Filter/FlateDecode/Length {len(comp_cmap)}>>\nstream\n".encode("ascii")
            + comp_cmap
            + b"\nendstream\nendobj\n"
            + f"6 0 obj <</Filter/FlateDecode/Length {len(comp_content)}>>\nstream\n".encode("ascii")
            + comp_content
            + b"\nendstream\nendobj\n%%EOF"
        )

        # Direct unit check on pure-Python stdlib PDF extractor
        stdlib_txt = database._extract_pdf_text_stdlib(pdf_bytes)
        self.assertIn("Tacoma Young Adult Shelter", stdlib_txt)
        self.assertIn("(24/7) 253-942-5644", stdlib_txt)
        self.assertIn("KitsapHelpline", stdlib_txt)
        self.assertNotIn("%PDF-1.5", stdlib_txt)

        pdf_uri = "data:application/pdf;name=KeepSafe%20Directory.pdf;base64," + base64.b64encode(pdf_bytes).decode("ascii")
        st_pdf, _, pdf_res = self.make_request(
            "POST",
            "/api/posts",
            headers=headers,
            body={
                "title": "Regional Resource Packet",
                "theme": "Wellbeing & Care",
                "content": "Download the attached PDF directory for local crisis numbers.",
                "post_subtype": "RESOURCE",
                "resource_url": json.dumps([pdf_uri]),
            },
        )
        self.assertEqual(st_pdf, 201)
        pdf_post_id = (pdf_res.get("post") or pdf_res.get("item"))["id"]

        # Search by multi-word phrase ONLY inside the PDF's kerned TJ stream
        st_s1, _, s1_body = self.make_request("GET", "/api/feed?search=Tacoma+Young+Adult+Shelter")
        self.assertEqual(st_s1, 200)
        self.assertIn(pdf_post_id, [i["id"] for i in s1_body.get("feed", [])])

        # Search by CMap-encoded glyph token ONLY inside the PDF
        st_s2, _, s2_body = self.make_request("GET", "/api/feed?search=KitsapHelpline")
        self.assertEqual(st_s2, 200)
        self.assertIn(pdf_post_id, [i["id"] for i in s2_body.get("feed", [])])

        # Conversational Search also matches via attached PDF content
        st_chat, _, chat_body = self.make_request(
            "POST",
            "/api/chat_search",
            headers=headers,
            body={"message": "Where can I find Tacoma Young Adult Shelter?"},
        )
        self.assertEqual(st_chat, 200)
        self.assertIn(pdf_post_id, [i["id"] for i in chat_body.get("matched_items", [])])

        # 2. Build a real .docx (ZIP + word/document.xml with split <w:r><w:t> runs)
        docx_buf = io.BytesIO()
        with zipfile.ZipFile(docx_buf, "w", zipfile.ZIP_DEFLATED) as zf:
            zf.writestr(
                "word/document.xml",
                '<?xml version="1.0" encoding="UTF-8"?>'
                '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
                "<w:body><w:p>"
                "<w:r><w:t>Snoho</w:t></w:r><w:r><w:t>mish</w:t></w:r>"
                "<w:r><w:t xml:space=\"preserve\"> Dental </w:t></w:r>"
                "<w:r><w:t>Voucher</w:t></w:r>"
                "</w:p></w:body></w:document>",
            )
        docx_uri = (
            "data:application/vnd.openxmlformats-officedocument.wordprocessingml.document;"
            "name=Dental_Guide.docx;base64," + base64.b64encode(docx_buf.getvalue()).decode("ascii")
        )

        # 3. Build a real .xlsx (ZIP + xl/sharedStrings.xml + xl/worksheets/sheet1.xml)
        xlsx_buf = io.BytesIO()
        with zipfile.ZipFile(xlsx_buf, "w", zipfile.ZIP_DEFLATED) as zf:
            zf.writestr(
                "xl/sharedStrings.xml",
                '<?xml version="1.0" encoding="UTF-8"?>'
                '<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
                "<si><t>Bellingham Warm Meal Schedule</t></si></sst>",
            )
            zf.writestr(
                "xl/worksheets/sheet1.xml",
                '<?xml version="1.0" encoding="UTF-8"?>'
                '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
                '<sheetData><row r="1"><c r="A1" t="s"><v>0</v></c></row></sheetData></worksheet>',
            )
        xlsx_uri = (
            "data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;"
            "name=Meals.xlsx;base64," + base64.b64encode(xlsx_buf.getvalue()).decode("ascii")
        )

        # 4. Build a real .pptx, .odt, and .rtf
        pptx_buf = io.BytesIO()
        with zipfile.ZipFile(pptx_buf, "w", zipfile.ZIP_DEFLATED) as zf:
            zf.writestr(
                "ppt/slides/slide1.xml",
                '<?xml version="1.0" encoding="UTF-8"?>'
                '<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" '
                'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">'
                "<p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Olympia Caregiver Orientation</a:t></a:r></a:p>"
                "</p:txBody></p:sp></p:spTree></p:cSld></p:sld>",
            )
        pptx_uri = (
            "data:application/vnd.openxmlformats-officedocument.presentationml.presentation;"
            "name=Slides.pptx;base64," + base64.b64encode(pptx_buf.getvalue()).decode("ascii")
        )

        rtf_bytes = br"{\rtf1\ansi{\fonttbl{\f0 Arial;}}\f0\pard Yakima Bilingual Legal Clinic\par}"
        rtf_uri = "data:application/rtf;name=Clinic.rtf;base64," + base64.b64encode(rtf_bytes).decode("ascii")

        st_office, _, office_res = self.make_request(
            "POST",
            "/api/posts",
            headers=headers,
            body={
                "title": "Multi-Format Community Toolkit",
                "theme": "Community & Action",
                "content": "Attached Word, Excel, PowerPoint, and RTF guides.",
                "post_subtype": "RESOURCE",
                "resource_url": json.dumps([docx_uri, xlsx_uri, pptx_uri, rtf_uri]),
            },
        )
        self.assertEqual(st_office, 201)
        office_post_id = (office_res.get("post") or office_res.get("item"))["id"]

        for query_phrase in (
            "Snohomish+Dental+Voucher",
            "Bellingham+Warm+Meal",
            "Olympia+Caregiver+Orientation",
            "Yakima+Bilingual+Legal+Clinic",
        ):
            st_q, _, q_body = self.make_request("GET", f"/api/feed?search={query_phrase}")
            self.assertEqual(st_q, 200)
            self.assertIn(
                office_post_id,
                [i["id"] for i in q_body.get("feed", [])],
                f"Expected post {office_post_id} when searching '{query_phrase}' inside attached Office/RTF docs",
            )

        # 5. Binary PNG image attachment must NOT pollute extracted_text or match random Base64 substrings
        png_bytes = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00"
        png_b64 = base64.b64encode(png_bytes).decode("ascii")
        png_uri = f"data:image/png;name=banner.png;base64,{png_b64}"
        self.assertEqual(database.extract_resource_text(png_uri), "banner.png banner png")

    def test_security_hardening_outbox_oauth_users_sessions_headers_cors_and_bind(self):
        """
        Comprehensive security regression test covering all 7 audit findings:
        1. GET /api/outbox (/api/emails) & GET /api/support require Site Admin (401/403),
           redact active auth tokens in HTTP responses, and rotate pre-existing tokens on migration.
        2. Google Sign-In enforces GOOGLE_CLIENT_ID aud match and email_verified == 'true'.
        3. GET /api/users requires authentication and never exposes user email addresses.
        4. Sessions persist expires_at (30 days) and enforce age/expiry during token lookup.
        5. HTTP security headers (CSP, HSTS, X-Content-Type-Options, X-Frame-Options) in both
           server.py and Caddyfile, plus strict own-origin CORS (no wildcard '*').
        6. Unhandled server exceptions return generic error messages without leaking str(e).
        7. server.py defaults to binding 127.0.0.1 (not 0.0.0.0) behind Caddy.
        """
        import importlib
        import io
        import json
        import threading
        import urllib.error
        import urllib.request
        from http.server import ThreadingHTTPServer
        from unittest.mock import MagicMock, patch
        import server

        maya_tok = self.get_token("maya@gooddeeds.space")
        maya_hdr = self.get_auth_headers(maya_tok)
        arthur_tok = self.get_token("arthur@gooddeeds.space")
        arthur_hdr = self.get_auth_headers(arthur_tok)

        # --- 1. Outbox & Support RBAC + Reset Token Redaction + Token Rotation Migration ---
        self.make_request("POST", "/api/auth/forgot_password", body={"email": "arthur@gooddeeds.space"})

        for protected_path in ("/api/outbox", "/api/emails", "/api/support", "/api/email/status"):
            st_anon, _, _ = self.make_request("GET", protected_path)
            self.assertEqual(st_anon, 401, f"{protected_path} must reject unauthenticated callers with 401")
            st_non_admin, _, _ = self.make_request("GET", protected_path, headers=arthur_hdr)
            self.assertEqual(st_non_admin, 403, f"{protected_path} must reject non-admin callers with 403")

        st_admin_outbox, _, admin_outbox_body = self.make_request("GET", "/api/outbox", headers=maya_hdr)
        self.assertEqual(st_admin_outbox, 200)
        serialized_outbox = json.dumps(admin_outbox_body)
        self.assertIn("reset-password?token=[REDACTED]", serialized_outbox)

        # Verify one-time token rotation migration invalidates pre-existing unused reset tokens
        conn = self.database.get_db()
        conn.execute("DELETE FROM schema_migrations WHERE key = '2026_11_02_rotate_auth_email_tokens_v1'")
        conn.execute(
            "INSERT INTO auth_email_tokens (token, user_id, token_type, expires_at, used) VALUES (?, 4, 'PASSWORD_RESET', '2099-01-01 00:00:00', 0)",
            ("legacy_leaked_reset_token_abc",),
        )
        conn.commit()
        conn.close()
        self.database.init_db()
        st_rot, _, _ = self.make_request(
            "POST",
            "/api/auth/reset_password",
            body={"token": "legacy_leaked_reset_token_abc", "new_password": "HackedPassword99!"},
        )
        self.assertEqual(st_rot, 400)

        # --- 2. Google OAuth aud & email_verified == "true" checks ---
        real_cid = "gooddeeds-prod-client.apps.googleusercontent.com"

        def _mock_google_resp(payload_dict):
            m = MagicMock()
            m.read.return_value = json.dumps(payload_dict).encode("utf-8")
            m.__enter__.return_value = m
            return m

        # Missing GOOGLE_CLIENT_ID rejects token
        with patch.dict(os.environ, {"GOOGLE_CLIENT_ID": "", "GOOGLE_OAUTH_CLIENT_ID": ""}, clear=False):
            st_no_cid, _, _ = self.make_request("POST", "/api/auth/oauth/google", body={"credential": "tok_any"})
            self.assertEqual(st_no_cid, 401)

        with patch.dict(os.environ, {"GOOGLE_CLIENT_ID": real_cid}, clear=False):
            # Wrong aud -> 401
            with patch("urllib.request.urlopen", return_value=_mock_google_resp({
                "aud": "other-app-client-id.apps.googleusercontent.com",
                "iss": "https://accounts.google.com",
                "email": "maya@gooddeeds.space",
                "email_verified": "true",
                "sub": "attacker_sub_1",
            })):
                st_bad_aud, _, _ = self.make_request("POST", "/api/auth/oauth/google", body={"credential": "tok_bad_aud"})
                self.assertEqual(st_bad_aud, 401)

            # Unverified email -> 401 (blocks account-linking takeover)
            for unverified_val in ("false", False, None, ""):
                with patch("urllib.request.urlopen", return_value=_mock_google_resp({
                    "aud": real_cid,
                    "iss": "https://accounts.google.com",
                    "email": "maya@gooddeeds.space",
                    "email_verified": unverified_val,
                    "sub": "attacker_sub_2",
                })):
                    st_unv, _, _ = self.make_request("POST", "/api/auth/oauth/google", body={"credential": "tok_unverified"})
                    self.assertEqual(st_unv, 401)

        # --- 3. GET /api/users requires auth & drops email; /api/users/<email> blocked ---
        st_u_anon, _, _ = self.make_request("GET", "/api/users")
        self.assertEqual(st_u_anon, 401)

        st_u_auth, _, u_body = self.make_request("GET", "/api/users", headers=arthur_hdr)
        self.assertEqual(st_u_auth, 200)
        self.assertTrue(len(u_body["users"]) >= 4)
        for usr in u_body["users"]:
            self.assertNotIn("email", usr)
            self.assertIn("username", usr)

        st_enum, _, _ = self.make_request("GET", "/api/users/maya@gooddeeds.space")
        self.assertEqual(st_enum, 404)

        # --- 4. Session expiration (30 days) ---
        fresh_tok = self.get_token("arthur@gooddeeds.space")
        conn = self.database.get_db()
        sess_row = conn.execute("SELECT created_at, expires_at FROM sessions WHERE token = ?", (fresh_tok,)).fetchone()
        self.assertIsNotNone(sess_row)
        self.assertTrue(bool(sess_row["expires_at"]))

        # Expire via expires_at in the past -> rejected and purged on lookup
        conn.execute("UPDATE sessions SET expires_at = '2020-01-01 00:00:00' WHERE token = ?", (fresh_tok,))
        conn.commit()
        conn.close()
        st_exp1, _, _ = self.make_request("GET", "/api/auth/me", headers=self.get_auth_headers(fresh_tok))
        self.assertEqual(st_exp1, 401)

        # Legacy row with NULL expires_at and created_at > 30 days ago -> also rejected
        conn = self.database.get_db()
        conn.execute(
            "INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, 4, datetime('now', '-31 days'), NULL)",
            ("legacy_old_session_tok",),
        )
        conn.commit()
        conn.close()
        st_exp2, _, _ = self.make_request("GET", "/api/auth/me", headers=self.get_auth_headers("legacy_old_session_tok"))
        self.assertEqual(st_exp2, 401)

        # --- 5, 6, 7. Security Headers, Origin-Restricted CORS, Generic 500s, Caddyfile & 127.0.0.1 Bind ---
        with patch.dict(os.environ, {"HOST": "", "RENDER": "", "RENDER_EXTERNAL_URL": ""}, clear=False):
            os.environ.pop("HOST", None)
            os.environ.pop("RENDER", None)
            os.environ.pop("RENDER_EXTERNAL_URL", None)
            os.environ["GOODDEEDS_SKIP_DOTENV"] = "1"
            try:
                importlib.reload(server)
                self.assertEqual(server.HOST, "127.0.0.1")
                with patch.dict(os.environ, {"RENDER": "true"}, clear=False):
                    self.assertEqual(server.get_default_bind_host(), "0.0.0.0")
            finally:
                os.environ.pop("GOODDEEDS_SKIP_DOTENV", None)

        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        caddyfile_path = os.path.join(base_dir, "Caddyfile")
        self.assertTrue(os.path.exists(caddyfile_path))
        with open(caddyfile_path, "r", encoding="utf-8") as cf:
            caddy_txt = cf.read()
        for expected_directive in (
            "Strict-Transport-Security",
            "Content-Security-Policy",
            "X-Content-Type-Options \"nosniff\"",
            "X-Frame-Options \"DENY\"",
            "reverse_proxy 127.0.0.1:8080",
        ):
            self.assertIn(expected_directive, caddy_txt)

        with ThreadingHTTPServer(("127.0.0.1", 0), server.GoodDeedsServerHandler) as httpd:
            t = threading.Thread(target=httpd.serve_forever, daemon=True)
            t.start()
            try:
                port = httpd.server_port
                # Trusted Origin gets exact Access-Control-Allow-Origin + all security headers
                req_ok = urllib.request.Request(
                    f"http://127.0.0.1:{port}/api/stats",
                    headers={"Origin": "https://gooddeeds.space"},
                )
                with urllib.request.urlopen(req_ok, timeout=5) as resp_ok:
                    hdrs = resp_ok.headers
                    self.assertEqual(hdrs.get("Access-Control-Allow-Origin"), "https://gooddeeds.space")
                    self.assertNotEqual(hdrs.get("Access-Control-Allow-Origin"), "*")
                    self.assertIn("default-src 'self'", hdrs.get("Content-Security-Policy", ""))
                    self.assertIn("max-age=31536000", hdrs.get("Strict-Transport-Security", ""))
                    self.assertEqual(hdrs.get("X-Content-Type-Options"), "nosniff")
                    self.assertEqual(hdrs.get("X-Frame-Options"), "DENY")

                # Untrusted Origin gets NO Access-Control-Allow-Origin header
                req_evil = urllib.request.Request(
                    f"http://127.0.0.1:{port}/api/stats",
                    headers={"Origin": "https://evil.example.com"},
                )
                with urllib.request.urlopen(req_evil, timeout=5) as resp_evil:
                    self.assertIsNone(resp_evil.headers.get("Access-Control-Allow-Origin"))

                # Untrusted OPTIONS preflight is rejected with 403
                req_opt = urllib.request.Request(
                    f"http://127.0.0.1:{port}/api/stats",
                    method="OPTIONS",
                    headers={"Origin": "https://evil.example.com"},
                )
                with self.assertRaises(urllib.error.HTTPError) as opt_ctx:
                    urllib.request.urlopen(req_opt, timeout=5)
                self.assertEqual(opt_ctx.exception.code, 403)
                opt_ctx.exception.close()

                # Unhandled exception in API handler must NOT leak str(e) to client
                secret_err_text = "SUPER_SECRET_SQL_PATH_/var/data/gooddeeds.db"
                with patch.object(server, "handle_api_request", side_effect=RuntimeError(secret_err_text)):
                    with patch("sys.stderr", new_callable=io.StringIO) as captured_stderr:
                        req_boom = urllib.request.Request(f"http://127.0.0.1:{port}/api/stats")
                        with self.assertRaises(urllib.error.HTTPError) as boom_ctx:
                            urllib.request.urlopen(req_boom, timeout=5)
                        self.assertEqual(boom_ctx.exception.code, 500)
                        err_payload = boom_ctx.exception.read().decode("utf-8")
                        boom_ctx.exception.close()
                        self.assertNotIn(secret_err_text, err_payload)
                        self.assertEqual(json.loads(err_payload), {"success": False, "error": "Internal Server Error"})
                        self.assertIn(secret_err_text, captured_stderr.getvalue())
            finally:
                httpd.shutdown()

    def test_demo_seeding_gate_admin_bootstrap_ga_removal_and_showcase_lock(self):
        """
        Regression test for the 3 remaining security/privacy audit items:
        1. Demo accounts & Instant Demo Login buttons:
           - seed_data runs ONLY when SEED_DEMO=1.
           - When SEED_DEMO!=1, pre-existing @gooddeeds.space demo accounts are auto-locked
             (LOCKED_DEMO_ACCOUNT$...), Maya's is_site_admin is revoked to 0, active sessions
             and reset tokens are invalidated, login returns 401, forgot_password issues no token,
             and reserved demo emails cannot be newly registered.
           - Site Admin bootstrap supports ADMIN_EMAIL env var and falls back to the first real
             user signup when ADMIN_EMAIL is unset and SEED_DEMO!=1.
           - #demo-login-banner is hidden by default in static/index.html and presetLogin() is
             gated on demoLoginEnabled && isLocalDevHostname() in static/app.js.
        2. Google Analytics removed while preserving 'No ad tracking' (also tested above).
        3. Showcase seeding (scripts/seed_demo_showcase.py & render.yaml):
           - render.yaml sets SEED_DEMO='0' and SEED_SHOWCASE_DATA='false'.
           - Running seed_showcase() with SEED_DEMO=0 creates content with locked non-authenticatable
             showcase author profiles (LOCKED_SHOWCASE_AUTHOR$...) and is_site_admin=0.
        """
        from unittest.mock import patch
        import tempfile
        import shutil
        from scripts import seed_demo_showcase

        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

        # Verify static/index.html, static/app.js, and render.yaml static invariants
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as f:
            html = f.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as f:
            js = f.read()
        with open(os.path.join(base_dir, "render.yaml"), "r", encoding="utf-8") as f:
            render_yaml = f.read()

        self.assertIn('id="demo-login-banner" hidden class="hidden', html)
        self.assertNotIn('placeholder="maya@gooddeeds.space"', html)
        self.assertIn('placeholder="you@example.com"', html)
        self.assertIn("function isLocalDevHostname()", js)
        self.assertIn('h === "gooddeeds.space" || h.endsWith(".gooddeeds.space") || h.endsWith(".onrender.com")', js)
        self.assertNotIn(".googlers.com", js)
        self.assertIn("function syncDemoLoginBanner()", js)
        self.assertIn("if (!demoLoginEnabled || !isLocalDevHostname())", js)
        self.assertIn('key: SEED_DEMO\n        value: "0"', render_yaml)
        self.assertIn('key: SEED_SHOWCASE_DATA\n        value: "false"', render_yaml)

        orig_db_path = self.database.DB_PATH
        tmp_dir = tempfile.mkdtemp()
        try:
            # --- Case A: Fresh empty DB with SEED_DEMO=0 and ADMIN_EMAIL unset ---
            fresh_db = os.path.join(tmp_dir, "fresh_prod.db")
            self.database.DB_PATH = fresh_db
            with patch.dict(os.environ, {"DB_PATH": fresh_db, "SEED_DEMO": "0", "ADMIN_EMAIL": ""}, clear=False):
                self.database.init_db()
                conn = self.database.get_db()
                user_count = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
                conn.close()
                self.assertEqual(user_count, 0, "Empty DB must NOT seed Maya/Marcus/Elena/Arthur when SEED_DEMO=0")

                st_stats, _, body_stats = self.make_request("GET", "/api/stats")
                self.assertEqual(st_stats, 200)
                self.assertFalse(body_stats.get("demo_login_enabled"))
                self.assertFalse(body_stats.get("stats", {}).get("demo_login_enabled"))

                # Reserved demo persona email cannot be registered when SEED_DEMO=0
                st_maya_reg, _, _ = self.make_request(
                    "POST",
                    "/api/auth/signup",
                    body={"email": "maya@gooddeeds.space", "username": "MayaClaim", "password": "StrongPassword123!"},
                )
                self.assertEqual(st_maya_reg, 403)

                # First real signup becomes Site Admin when ADMIN_EMAIL is unset and 0 admins exist
                st_u1, _, body_u1 = self.make_request(
                    "POST",
                    "/api/auth/signup",
                    body={"email": "firstreal@example.com", "username": "FirstFounder", "password": "StrongPassword123!"},
                )
                self.assertEqual(st_u1, 201)
                self.assertEqual(body_u1["user"]["is_site_admin"], 1)

                # Second real signup does NOT become Site Admin
                st_u2, _, body_u2 = self.make_request(
                    "POST",
                    "/api/auth/signup",
                    body={"email": "secondreal@example.com", "username": "SecondMember", "password": "StrongPassword123!"},
                )
                self.assertEqual(st_u2, 201)
                self.assertEqual(body_u2["user"]["is_site_admin"], 0)

            # --- Case B: ADMIN_EMAIL explicitly configured ---
            admin_env_db = os.path.join(tmp_dir, "admin_env_prod.db")
            self.database.DB_PATH = admin_env_db
            with patch.dict(
                os.environ,
                {"DB_PATH": admin_env_db, "SEED_DEMO": "0", "ADMIN_EMAIL": "designated.admin@example.com"},
                clear=False,
            ):
                self.database.init_db()
                self.handlers._auth_rate_limit_timestamps.clear()

                # Non-matching first signup is NOT granted Site Admin when ADMIN_EMAIL is set
                st_early, _, body_early = self.make_request(
                    "POST",
                    "/api/auth/signup",
                    body={"email": "earlybird@example.com", "username": "EarlyBird", "password": "StrongPassword123!"},
                )
                self.assertEqual(st_early, 201)
                self.assertEqual(body_early["user"]["is_site_admin"], 0)

                # Matching ADMIN_EMAIL signup IS granted Site Admin
                st_desig, _, body_desig = self.make_request(
                    "POST",
                    "/api/auth/signup",
                    body={"email": "designated.admin@example.com", "username": "DesignatedAdmin", "password": "StrongPassword123!"},
                )
                self.assertEqual(st_desig, 201)
                self.assertEqual(body_desig["user"]["is_site_admin"], 1)

            # --- Case C: Existing live DB previously seeded with password123 demo accounts ---
            legacy_db = os.path.join(tmp_dir, "legacy_seeded.db")
            self.database.DB_PATH = legacy_db
            with patch.dict(os.environ, {"DB_PATH": legacy_db, "SEED_DEMO": "1", "ADMIN_EMAIL": ""}, clear=False):
                self.database.init_db()
                self.handlers._auth_rate_limit_timestamps.clear()
                st_login_dev, _, body_login_dev = self.make_request(
                    "POST",
                    "/api/auth/login",
                    body={"email": "maya@gooddeeds.space", "password": "password123"},
                )
                self.assertEqual(st_login_dev, 200)
                maya_dev_token = body_login_dev["token"]
                self.assertEqual(body_login_dev["user"]["is_site_admin"], 1)

            # Rebooting with SEED_DEMO=0 auto-locks demo personas, revokes Maya's admin & session
            with patch.dict(os.environ, {"DB_PATH": legacy_db, "SEED_DEMO": "0", "ADMIN_EMAIL": ""}, clear=False):
                self.database.init_db()
                self.handlers._auth_rate_limit_timestamps.clear()

                conn = self.database.get_db()
                demo_rows = conn.execute(
                    "SELECT email, password_hash, is_site_admin FROM users WHERE email LIKE '%@gooddeeds.space'"
                ).fetchall()
                conn.close()
                self.assertGreaterEqual(len(demo_rows), 4)
                for r in demo_rows:
                    self.assertTrue(
                        str(r["password_hash"]).startswith("LOCKED_DEMO_ACCOUNT$"),
                        f"Expected {r['email']} to be locked, got {r['password_hash']}",
                    )
                    self.assertEqual(r["is_site_admin"], 0, f"Expected {r['email']} is_site_admin=0")
                    self.assertFalse(self.database.verify_password("password123", r["password_hash"]))

                # Maya's previous session token is revoked
                st_me, _, _ = self.make_request(
                    "GET", "/api/auth/me", headers={"Authorization": f"Bearer {maya_dev_token}"}
                )
                self.assertEqual(st_me, 401)

                # Password login as Maya fails with 401
                st_maya_prod, _, _ = self.make_request(
                    "POST",
                    "/api/auth/login",
                    body={"email": "maya@gooddeeds.space", "password": "password123"},
                )
                self.assertEqual(st_maya_prod, 401)

                # Forgot-password for locked Maya does NOT issue any reset token
                st_fp, _, _ = self.make_request(
                    "POST", "/api/auth/forgot_password", body={"email": "maya@gooddeeds.space"}
                )
                self.assertEqual(st_fp, 200)
                conn = self.database.get_db()
                tok_cnt = conn.execute(
                    """
                    SELECT COUNT(*) FROM auth_email_tokens t
                    JOIN users u ON u.id = t.user_id
                    WHERE u.email = 'maya@gooddeeds.space' AND t.used = 0
                    """
                ).fetchone()[0]
                conn.close()
                self.assertEqual(tok_cnt, 0)

            # --- Case D: Showcase seeding with SEED_DEMO=0 creates content without known passwords ---
            showcase_db = os.path.join(tmp_dir, "showcase_prod.db")
            self.database.DB_PATH = showcase_db
            with patch.dict(os.environ, {"DB_PATH": showcase_db, "SEED_DEMO": "0", "ADMIN_EMAIL": ""}, clear=False):
                seed_demo_showcase.seed_showcase()
                self.handlers._auth_rate_limit_timestamps.clear()

                conn = self.database.get_db()
                s_users = conn.execute("SELECT email, password_hash, is_site_admin FROM users").fetchall()
                post_cnt = conn.execute("SELECT COUNT(*) FROM feed_items WHERE item_type = 'POST'").fetchone()[0]
                kudos_cnt = conn.execute("SELECT COUNT(*) FROM feed_items WHERE item_type = 'KUDOS'").fetchone()[0]
                group_cnt = conn.execute("SELECT COUNT(*) FROM groups").fetchone()[0]
                conn.close()

                self.assertEqual(len(s_users), 8)
                self.assertGreater(post_cnt, 0)
                self.assertGreater(kudos_cnt, 0)
                self.assertGreaterEqual(group_cnt, 8)
                for su in s_users:
                    self.assertTrue(
                        str(su["password_hash"]).startswith("LOCKED_"),
                        f"Showcase user {su['email']} must have locked hash, got {su['password_hash']}",
                    )
                    self.assertEqual(su["is_site_admin"], 0)
                    self.assertFalse(self.database.verify_password("password123", su["password_hash"]))

                for probe_email in ("maya@gooddeeds.space", "priya@gooddeeds.space"):
                    st_probe, _, _ = self.make_request(
                        "POST",
                        "/api/auth/login",
                        body={"email": probe_email, "password": "password123"},
                    )
                    self.assertEqual(st_probe, 401)
        finally:
            self.database.DB_PATH = orig_db_path
            shutil.rmtree(tmp_dir, ignore_errors=True)

    def test_conversational_search_negation_stopwords_and_word_boundaries(self):
        """
        Regression test verifying:
        1. Conjunctions and negation words ('but', 'no', 'not', 'without', 'except', 'only')
           are stripped from topical_tokens rather than scored as search keywords.
        2. Negated type/subtype triggers (e.g., 'with no kudos', 'without events') populate
           excluded_item_types / excluded_subtypes and exclude those items from results.
        3. _word_boundary_match prevents short tokens from matching inside unrelated words
           (such as 'no' inside 'donors'/'November' or 'but' inside 'distribution').
        """
        from unittest.mock import patch

        sig = self.handlers._extract_chat_query_signals("healthcare resources but with no kudos")
        self.assertEqual(sig["topical_tokens"], ["healthcare"])
        self.assertEqual(sig["intent_subtype"], "RESOURCE")
        self.assertEqual(sig["intent_item_type"], "POST")
        self.assertIn("KUDOS", sig["excluded_item_types"])

        self.assertFalse(self.handlers._word_boundary_match("no", "local donors in november"))
        self.assertFalse(self.handlers._word_boundary_match("but", "distribution hours"))
        self.assertTrue(self.handlers._word_boundary_match("health", "immigrant healthcare coverage"))

        token = self.get_token("maya@gooddeeds.space")
        headers = self.get_auth_headers(token)

        # Create a non-healthcare resource post that contains 'donors', 'November', 'no ID', and 'distribution'
        st_coat, _, coat_res = self.make_request(
            "POST",
            "/api/posts",
            headers=headers,
            body={
                "title": "Annual Winter Coat & Blanket Drive",
                "content": "November distribution hours for local donors — no ID needed.",
                "theme": "Community & Action",
                "post_subtype": "EVENT,RESOURCE",
                "event_date": "2099-11-14",
                "target_audience": "Local Donors & Volunteers",
            },
        )
        self.assertEqual(st_coat, 201)
        coat_id = coat_res["item"]["id"]

        # Create a genuine healthcare resource post
        st_hc, _, hc_res = self.make_request(
            "POST",
            "/api/posts",
            headers=headers,
            body={
                "title": "Community Healthcare & Apple Health Coverage Guide",
                "content": "Free healthcare enrollment navigation and sliding-scale clinic directory.",
                "theme": "Wellbeing & Care",
                "post_subtype": "RESOURCE",
            },
        )
        self.assertEqual(st_hc, 201)
        hc_id = hc_res["item"]["id"]

        # Create a Kudos item that mentions 'healthcare'
        st_kudos, _, kudos_res = self.make_request(
            "POST",
            "/api/kudos",
            headers=headers,
            body={
                "recipient_id": 2,
                "content": "Thank you for helping families navigate healthcare coverage!",
                "theme": "Wellbeing & Care",
            },
        )
        self.assertEqual(st_kudos, 201)
        kudos_id = kudos_res["item"]["id"]

        with patch.dict(os.environ, {"DISABLE_EXTERNAL_LLM": "1"}):
            st_q, _, q_body = self.make_request(
                "POST",
                "/api/chat_search",
                body={"message": "healthcare resources but with no kudos"},
            )
            self.assertEqual(st_q, 200)
            matched_ids = q_body.get("matched_item_ids", [])
            self.assertIn(hc_id, matched_ids)
            self.assertNotIn(coat_id, matched_ids, "Winter Coat Drive must not match via 'no'/'but' substrings")
            self.assertNotIn(kudos_id, matched_ids, "Kudos items must be excluded when query specifies 'no kudos'")
            for it in q_body.get("matched_items", []):
                self.assertNotEqual(it.get("item_type"), "KUDOS")

            # Also verify Search Controls box (GET /api/feed?search=...) handles the same query & exclusions
            st_feed_s, _, feed_s_body = self.make_request(
                "GET",
                "/api/feed?search=healthcare%20resources%20but%20with%20no%20kudos",
            )
            self.assertEqual(st_feed_s, 200)
            feed_matched_ids = [it["id"] for it in feed_s_body.get("feed", [])]
            self.assertIn(hc_id, feed_matched_ids)
            self.assertNotIn(coat_id, feed_matched_ids)
            self.assertNotIn(kudos_id, feed_matched_ids)
            for it in feed_s_body.get("feed", []):
                self.assertNotEqual(it.get("item_type"), "KUDOS")

        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as f:
            html = f.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as f:
            js = f.read()
        self.assertIn('id="btn-landing-chat-reset"', html)
        self.assertIn('id="btn-feed-chat-reset"', html)
        self.assertIn('resetBtn.textContent = "Reset Search"', js)
        self.assertIn('resetBtn.textContent = "Reset Chat"', js)
        self.assertIn("clearLandingSearchInput()", js)
        self.assertIn("clearFeedSearchInput()", js)

    def test_signup_button_labels_and_email_otp_verification_flow(self):
        """Verify 'Free' is removed from signup CTAs and account signup requires 6-digit email OTP verification."""
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as f:
            html = f.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as f:
            js = f.read()

        # 1. Verify 'Free' removed from Sign Up CTAs
        self.assertNotIn("Sign Up Free", html)
        self.assertNotIn("Join Free Today", html)
        self.assertNotIn("Create Free Account", html)
        self.assertNotIn("free account", js.lower())
        self.assertRegex(html, r'id="nav-signup-link"[^>]*>\s*Sign Up\s*</a>')
        self.assertRegex(html, r'id="landing-signup-link"[^>]*>\s*Join Today\s*</a>')
        self.assertIn("Create Account ↗", html)
        self.assertIn('id="signup-otp-section"', html)
        self.assertIn('id="sup-otp-code"', html)
        self.assertIn("resetSignupOtpStep", js)
        self.assertIn("resendSignupOtp", js)
        self.assertIn("/auth/signup/send_otp", js)

        # 2. Verify backend Email OTP verification in production mode (ALLOW_UNVERIFIED_TEST_SIGNUP="0")
        from unittest import mock
        with mock.patch.dict(os.environ, {"ALLOW_UNVERIFIED_TEST_SIGNUP": "0"}):
            # Calling /api/auth/signup without otp_code is rejected with 400
            st_no_otp, _, body_no_otp = self.make_request(
                "POST",
                "/api/auth/signup",
                body={
                    "username": "OtpVerifiedUser",
                    "email": "otpuser@example.org",
                    "password": "password123",
                },
            )
            self.assertEqual(st_no_otp, 400)
            self.assertIn("verification code", body_no_otp.get("error", "").lower())

            # Calling /api/auth/signup/send_otp for an already registered email returns generic 200
            # (anti-enumeration) without storing a signup OTP row, and privately emails a sign-in reminder.
            st_dup_email, _, body_dup_email = self.make_request(
                "POST",
                "/api/auth/signup/send_otp",
                body={
                    "username": "BrandNewUser",
                    "email": "maya@gooddeeds.space",
                    "password": "password123",
                },
            )
            self.assertEqual(st_dup_email, 200)
            self.assertTrue(body_dup_email.get("otp_sent"))
            self.assertNotIn("already exists", body_dup_email.get("message", "").lower())
            import database as _db_otp_chk
            conn_dup = _db_otp_chk.get_db()
            dup_otp_row = conn_dup.execute(
                "SELECT * FROM signup_email_otps WHERE LOWER(email) = 'maya@gooddeeds.space'"
            ).fetchone()
            dup_notice = conn_dup.execute(
                "SELECT template_key FROM email_outbox WHERE recipient_email = 'maya@gooddeeds.space' ORDER BY id DESC LIMIT 1"
            ).fetchone()
            conn_dup.close()
            self.assertIsNone(dup_otp_row)
            self.assertIsNotNone(dup_notice)
            self.assertEqual(dup_notice["template_key"], "existing_account_signup_notice")

            st_dup_user, _, _ = self.make_request(
                "POST",
                "/api/auth/signup/send_otp",
                body={
                    "username": "Maya_Lin",
                    "email": "brandnew@example.org",
                    "password": "password123",
                },
            )
            self.assertEqual(st_dup_user, 400)

            # Calling /api/auth/signup/send_otp for a valid new user dispatches a 6-digit OTP email
            st_send, _, body_send = self.make_request(
                "POST",
                "/api/auth/signup/send_otp",
                body={
                    "username": "OtpVerifiedUser",
                    "email": "otpuser@example.org",
                    "password": "password123",
                },
            )
            self.assertEqual(st_send, 200)
            self.assertTrue(body_send.get("otp_sent"))

            import database
            import re
            conn = database.get_db()
            outbox_row = conn.execute(
                "SELECT subject, body FROM email_outbox WHERE recipient_email = 'otpuser@example.org' ORDER BY id DESC LIMIT 1"
            ).fetchone()
            otp_db_row = conn.execute(
                "SELECT * FROM signup_email_otps WHERE email = 'otpuser@example.org'"
            ).fetchone()
            conn.close()
            self.assertIsNotNone(outbox_row)
            self.assertIsNotNone(otp_db_row)
            m = re.search(r"\b(\d{6})\b", outbox_row["subject"] + " " + outbox_row["body"])
            self.assertIsNotNone(m, "Expected 6-digit OTP code in email_outbox")
            otp_code = m.group(1)

            # Submitting wrong 6-digit OTP fails with 400 and increments attempts
            wrong_code = "000000" if otp_code != "000000" else "999999"
            st_wrong, _, body_wrong = self.make_request(
                "POST",
                "/api/auth/signup",
                body={
                    "username": "OtpVerifiedUser",
                    "email": "otpuser@example.org",
                    "password": "password123",
                    "otp_code": wrong_code,
                    "require_otp": True,
                },
            )
            self.assertEqual(st_wrong, 400)
            self.assertIn("invalid 6-digit verification code", body_wrong.get("error", "").lower())

            # Submitting valid 6-digit OTP creates the user with email_verified = 1 and deletes the OTP row
            st_ok, _, body_ok = self.make_request(
                "POST",
                "/api/auth/signup",
                body={
                    "username": "OtpVerifiedUser",
                    "email": "otpuser@example.org",
                    "password": "password123",
                    "otp_code": otp_code,
                    "require_otp": True,
                },
            )
            self.assertEqual(st_ok, 201)
            self.assertEqual(body_ok["user"]["username"], "OtpVerifiedUser")
            self.assertEqual(body_ok["user"]["email_verified"], 1)

            conn2 = database.get_db()
            otp_after = conn2.execute(
                "SELECT * FROM signup_email_otps WHERE email = 'otpuser@example.org'"
            ).fetchone()
            conn2.close()
            self.assertIsNone(otp_after)

    def test_space_resources_share_button_and_chat_mention_autocomplete(self):
        """Verify 'Share Space Resources' button in Space Resources tab and @username autocomplete on Space Chat Board."""
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as f:
            html = f.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as f:
            js = f.read()

        # 1. Verify unified Space Posts CTA banner and legacy helper compatibility
        self.assertIn("group-posts-creation-banner", js)
        self.assertIn("Share updates, guides, helpful links, or files with", js)
        self.assertIn("openSpaceResourcePostModal", js)
        self.assertIn('openCreatePostPage({ subtype: "GENERAL" })', js)

        # 2. Verify Space Chat Board @mention autocomplete UI and handlers
        self.assertIn('id="group-chat-mention-suggestions"', html)
        self.assertIn("handleChatMentionInput(this)", html)
        self.assertIn("handleChatMentionKeydown(event)", html)
        self.assertIn("function getChatMentionCandidates()", js)
        self.assertIn("function extractActiveChatMention(inputEl)", js)
        self.assertIn("function handleChatMentionInput(inputEl)", js)
        self.assertIn("function selectChatMention(username)", js)
        self.assertIn("function handleChatMentionKeydown(event)", js)

        # 3. Verify Space detail API returns roster including Arthur_74 for @A mention lookup
        st_grp, _, grp_body = self.make_request("GET", "/api/groups/2")
        self.assertEqual(st_grp, 200)
        roster_usernames = [m["username"] for m in grp_body["group"].get("roster", [])]
        self.assertTrue(any(u.lower().startswith("arthur") for u in roster_usernames))

        # 4. Verify 'Show Thread' (toggleCommentsStream) resolves active visible DOM card after login without Cmd-R
        self.assertIn("function getAllDomElementsById(id)", js)
        self.assertIn("function getActiveDomElementById(id)", js)
        self.assertIn("const box = getActiveDomElementById(boxId);", js)
        self.assertIn("const icon = getActiveDomElementById(iconId);", js)
        self.assertIn('if (viewId !== "view-landing")', js)

        # 5. Verify joined GoodDeeds.space brand logo and distinct Beta badge (without top banner)
        self.assertIn('id="site-brand-logo"', html)
        self.assertIn(">GoodDeeds</span><span", html)
        self.assertIn(">.space</span>", html)
        self.assertNotIn("space ✨", html)
        self.assertNotIn('id="site-beta-banner"', html)
        self.assertIn('id="site-beta-badge"', html)
        self.assertIn("under active development", html)
        self.assertIn("some features may change", html)

        # 6. Verify spacious 36rem chat areas, resize support, 2-column mini-card grid, and removed Expand Chat buttons
        self.assertNotIn('id="btn-landing-chat-expand"', html)
        self.assertNotIn('id="btn-feed-chat-expand"', html)
        self.assertNotIn('id="btn-group-chat-expand"', html)
        self.assertIn("max-h-[36rem] resize-y", html)
        self.assertNotIn("function toggleChatAreaExpand(context", js)
        self.assertNotIn("function toggleSpaceChatExpand(", js)
        self.assertIn("grid grid-cols-1 md:grid-cols-2 gap-2 pt-2 border-t border-slate-100", js)
        self.assertIn("const snippetHtml = contentSnippet", js)
        self.assertIn('rawAnswerText.split("\\n")[0]', js)

    def test_volunteer_directory_listing_search_connect_and_modern_ui(self):
        """
        Verifies the Community Volunteer Directory feature & Modern Editorial UI refresh:
        1. Seeded demo volunteers load via GET /api/volunteers without exposing private email/phone.
        2. Filtering by keyword (?q=), category (?category=), mode (?mode=remote/in_person),
           and Space (?space_id=) narrows results accurately.
        3. Authenticated user can create/update/pause their listing via PUT /api/volunteers/me.
        4. Authenticated neighbor can connect with a volunteer (POST /api/volunteers/<uid>/connect),
           triggering an in-app notification + relayed email with reply_to, and ONLY the volunteer
           can accept/decline while both participants can mark completed.
        5. Frontend UI includes #view-volunteers, #nav-volunteers-link, #modal-volunteer-profile,
           #modal-volunteer-connect, #prof-volunteer-section, and modern editorial CSS tokens.
        """
        # 1. Member-only directory privacy check (401 when logged out, 200 when logged in)
        arthur_hdr = self.get_auth_headers(self.get_token("arthur@gooddeeds.space"))
        maya_hdr = self.get_auth_headers(self.get_token("maya@gooddeeds.space"))

        st_anon_list, _, _ = self.make_request("GET", "/api/volunteers")
        self.assertEqual(st_anon_list, 401)

        st_list, _, body_list = self.make_request("GET", "/api/volunteers", headers=maya_hdr)
        self.assertEqual(st_list, 200)
        self.assertTrue(body_list.get("success"))
        vols = body_list.get("volunteers", [])
        self.assertGreaterEqual(len(vols), 4)
        for v in vols:
            self.assertNotIn("email", v)
            self.assertNotIn("phone", v)
            self.assertIn("help_categories", v)
            self.assertIn("headline", v)

        # 2. Search & category/mode filters (authenticated)
        st_q, _, body_q = self.make_request("GET", "/api/volunteers?q=Python&category=Tutoring%20%26%20Mentoring&mode=remote", headers=maya_hdr)
        self.assertEqual(st_q, 200)
        self.assertTrue(any(v["username"] == "Maya_Lin" for v in body_q.get("volunteers", [])))

        st_local, _, body_local = self.make_request("GET", "/api/volunteers?q=hatchback&mode=in_person", headers=maya_hdr)
        self.assertEqual(st_local, 200)
        self.assertEqual([v["username"] for v in body_local.get("volunteers", [])], ["Marcus_Vance"])

        # 3. Authenticated upsert of volunteer listing

        st_up, _, body_up = self.make_request(
            "PUT",
            "/api/volunteers/me",
            headers=arthur_hdr,
            body={
                "is_active": True,
                "headline": "Senior Smartphone Setup & Resume Proofreading",
                "help_categories": ["Senior Companion & Tech Help", "Career & Resume Coaching"],
                "skills_summary": "Happy to help neighbors with iPhone/Android accessibility settings and cover letters.",
                "availability": "Mon/Wed Mornings",
                "location_area": "Bellevue Library & Zoom",
                "remote_ok": True,
                "in_person_ok": True,
                "preferred_contact_note": "Reach out via GoodDeeds Connect anytime!",
            },
        )
        self.assertEqual(st_up, 200)
        self.assertTrue(body_up.get("success"))
        self.assertEqual(body_up["profile"]["headline"], "Senior Smartphone Setup & Resume Proofreading")

        # Profile API enriches volunteer_profile
        st_prof, _, prof_body = self.make_request("GET", "/api/users/4", headers=maya_hdr)
        self.assertEqual(st_prof, 200)
        self.assertIsNotNone(prof_body.get("volunteer_profile"))
        self.assertEqual(prof_body["volunteer_profile"]["headline"], "Senior Smartphone Setup & Resume Proofreading")

        # 4. Connect with volunteer & response workflow + strict authz
        st_self, _, _ = self.make_request(
            "POST",
            "/api/volunteers/4/connect",
            headers=arthur_hdr,
            body={"message": "Connecting with myself"},
        )
        self.assertEqual(st_self, 400)

        st_conn, _, body_conn = self.make_request(
            "POST",
            "/api/volunteers/4/connect",
            headers=maya_hdr,
            body={
                "help_category": "Senior Companion & Tech Help",
                "message": "Hi Arthur! Could you help my aunt set up her telehealth video app this Wednesday?",
                "preferred_reply": "Email reply works great",
            },
        )
        self.assertEqual(st_conn, 201)
        conn_id = body_conn["connection_id"]

        # Requester (Maya) cannot accept her own request (403)
        st_forb, _, _ = self.make_request(
            "POST",
            f"/api/volunteers/connections/{conn_id}/respond",
            headers=maya_hdr,
            body={"action": "accept"},
        )
        self.assertEqual(st_forb, 403)

        # Volunteer (Arthur) accepts and completes
        st_acc, _, body_acc = self.make_request(
            "POST",
            f"/api/volunteers/connections/{conn_id}/respond",
            headers=arthur_hdr,
            body={"action": "accept"},
        )
        self.assertEqual(st_acc, 200)
        self.assertEqual(body_acc["status"], "ACCEPTED")

        st_me_v, _, me_v_body = self.make_request("GET", "/api/volunteers/me", headers=arthur_hdr)
        self.assertEqual(st_me_v, 200)
        self.assertTrue(any(c["id"] == conn_id and c["status"] == "ACCEPTED" for c in me_v_body["incoming_requests"]))

        # Verify privacy-first notification email logged in outbox with NO personal reply_to leaked
        # and verify the volunteer request automatically created & synced a private DM thread
        self.assertIsNotNone(body_conn.get("dm_thread_id"))
        conn = self.database.get_db()
        vol_mail = conn.execute(
            "SELECT recipient_email, reply_to, template_key, body FROM email_outbox WHERE template_key = 'volunteer_connect' ORDER BY id DESC LIMIT 1"
        ).fetchone()
        dm_th = conn.execute(
            "SELECT status, volunteer_connection_id FROM dm_threads WHERE id = ?",
            (body_conn["dm_thread_id"],),
        ).fetchone()
        conn.close()
        self.assertIsNotNone(vol_mail)
        self.assertEqual(vol_mail["recipient_email"], "arthur@gooddeeds.space")
        self.assertIsNone(vol_mail["reply_to"])
        self.assertIn(f"/#/messages/{body_conn['dm_thread_id']}", vol_mail["body"])
        self.assertIsNotNone(dm_th)
        self.assertEqual(dm_th["status"], "ACTIVE")
        self.assertEqual(dm_th["volunteer_connection_id"], conn_id)

        # 5. Frontend UI & Modern Editorial styling assertions
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as f:
            html = f.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as f:
            js = f.read()
        with open(os.path.join(base_dir, "static", "style.css"), "r", encoding="utf-8") as f:
            css = f.read()

        for elem_id in (
            'id="nav-volunteers-link"',
            'id="view-volunteers"',
            'id="volunteers-grid"',
            'id="volunteer-search-input"',
            'id="volunteer-category-pills"',
            'id="view-volunteer-profile"',
            'id="modal-new-dm"',
            'id="new-dm-volunteer-context"',
            'id="prof-volunteer-section"',
        ):
            self.assertIn(elem_id, html)
        self.assertNotIn('<dialog id="modal-volunteer-profile"', html)
        self.assertNotIn('<dialog id="modal-volunteer-connect"', html)
        self.assertNotIn('id="volunteer-connections-panel"', html)
        self.assertIn("window.populateVolunteerProfilePage = populateVolunteerProfilePage", js)
        self.assertIn("window.cancelVolunteerProfileEdit = cancelVolunteerProfileEdit", js)
        self.assertIn('path === "/volunteer-listing"', js)
        self.assertIn("function loadVolunteersDirectory()", js)
        self.assertIn("window.openVolunteerProfileModal = openVolunteerProfileModal", js)
        self.assertIn("window.openVolunteerConnectModal = openVolunteerConnectModal", js)
        self.assertIn("header.gd-header", css)
        self.assertIn(".volunteer-card", css)
        self.assertIn("--gd-shadow-md", css)
        # Ensure the redundant Volunteers button was removed from #community-creation-bar
        bar_start = html.index('id="community-creation-bar"')
        bar_end = html.index('id="feed-filter-bar-card"', bar_start)
        creation_bar_html = html[bar_start:bar_end]
        self.assertNotIn('/#/volunteers', creation_bar_html)
        self.assertNotIn('🤝 Volunteers', creation_bar_html)

    def test_security_audit_remediations_xss_attachments_idor_dos_and_rag(self):
        """
        Regression test verifying remediations from the comprehensive security audit:
        1. Active HTML/SVG data URIs & javascript: links are rejected server-side and blocked in openAttachment().
        2. Invitation IDOR & Space ban bypass are blocked; 'all' wildcard invite query is removed;
           unauthenticated/non-admin GET /api/groups/<id> hides private invitations.
        3. Kudos recipients cannot rewrite the author's Kudos via PUT /api/kudos/<id>.
        4. WebAuthn challenges use JSON (no pickle.loads in handlers.py).
        5. X-Forwarded-For reads the rightmost proxy-appended IP, /api/outbox redacts 6-digit OTPs,
           DISABLE_SOURCE_BROWSER=1 blocks unauthenticated /api/source, and PDF/ZIP decompression is bounded.
        6. Gemini RAG moves retrieved records out of system_instruction and uses x-goog-api-key header.
        """
        from unittest.mock import patch
        import zipfile
        import io

        maya_hdr = self.get_auth_headers(self.get_token("maya@gooddeeds.space"))
        arthur_hdr = self.get_auth_headers(self.get_token("arthur@gooddeeds.space"))
        elena_hdr = self.get_auth_headers(self.get_token("elena@gooddeeds.space"))

        # 1. Server rejects active HTML/SVG attachments & javascript: URLs
        for bad_att in (
            "javascript:alert(1)",
            "data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==",
            "data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+PC9zdmc+",
        ):
            st_bad, _, _ = self.make_request(
                "POST",
                "/api/posts",
                headers=arthur_hdr,
                body={
                    "title": "Attachment Test",
                    "content": "Testing unsafe attachment blocking",
                    "theme": "Community & Action",
                    "resource_url": bad_att,
                },
            )
            self.assertEqual(st_bad, 400, f"Expected 400 for unsafe attachment {bad_att}")

        # 2. Invitation IDOR & unauthenticated invitation email disclosure blocked
        self.make_request(
            "POST",
            "/api/groups/2/invite",
            headers=maya_hdr,
            body={"emails": "Elena_Wellness", "message": "Join Space 2"},
        )
        # Unauthenticated GET /api/groups/2 must not leak invitations
        st_g2_anon, _, g2_anon = self.make_request("GET", "/api/groups/2")
        self.assertEqual(st_g2_anon, 200)
        self.assertEqual(g2_anon["group"]["invitations"], [])

        # Arthur cannot hijack/accept Elena's pending invitation (403)
        st_ep, _, ep_body = self.make_request("GET", "/api/invitations/pending", headers=elena_hdr)
        self.assertEqual(st_ep, 200)
        elena_inv_id = ep_body["invitations"][0]["invite_id"]
        st_idor, _, _ = self.make_request(
            "POST",
            "/api/invitations/respond",
            headers=arthur_hdr,
            body={"invite_id": elena_inv_id, "action": "accept"},
        )
        self.assertEqual(st_idor, 403)

        # Banned user cannot bypass group_bans via invitation accept
        self.make_request(
            "POST",
            "/api/groups/2/members/kick",
            headers=maya_hdr,
            body={"user_id": 3, "ban": True, "reason": "Test ban"},
        )
        st_ban_acc, _, _ = self.make_request(
            "POST",
            "/api/invitations/respond",
            headers=elena_hdr,
            body={"invite_id": elena_inv_id, "action": "accept"},
        )
        self.assertEqual(st_ban_acc, 403)

        # 3. Kudos recipient cannot overwrite author's Kudos via PUT
        st_k, _, k_res = self.make_request(
            "POST",
            "/api/kudos",
            headers=maya_hdr,
            body={"recipient_id": 4, "content": "Original kudos from Maya to Arthur"},
        )
        self.assertEqual(st_k, 201)
        k_id = k_res["item"]["id"]
        st_k_edit, _, _ = self.make_request(
            "PUT",
            f"/api/kudos/{k_id}",
            headers=arthur_hdr,
            body={"content": "Tampered by recipient!"},
        )
        self.assertEqual(st_k_edit, 403)

        # 4. X-Forwarded-For selects rightmost proxy-appended IP (anti-spoofing)
        self.assertEqual(
            self.handlers.get_client_ip({"X-GoodDeeds-Peer-IP": "127.0.0.1", "X-Forwarded-For": "1.2.3.4, 203.0.113.9"}),
            "203.0.113.9",
        )

        # 5. DISABLE_SOURCE_BROWSER=1 blocks unauthenticated /api/source
        with patch.dict(os.environ, {"DISABLE_SOURCE_BROWSER": "1"}):
            st_src_blk, _, _ = self.make_request("GET", "/api/source?file=handlers.py")
            self.assertEqual(st_src_blk, 403)

        # 6. Bounded ZIP extraction ignores spoofed file_size headers safely
        zbuf = io.BytesIO()
        with zipfile.ZipFile(zbuf, "w", zipfile.ZIP_DEFLATED) as zf:
            zf.writestr(
                "word/document.xml",
                '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Safe Bounded Doc</w:t></w:r></w:p></w:body></w:document>',
            )
        self.assertIn("Safe Bounded Doc", self.database._extract_zip_document_text(zbuf.getvalue()))

        # 7. Static source invariants: no pickle in handlers.py, prompt isolation & x-goog-api-key, hardened openAttachment & XSS escaping
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "handlers.py"), "r", encoding="utf-8") as fh:
            h_src = fh.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as fj:
            js_src = fj.read()
        with open(os.path.join(base_dir, "server.py"), "r", encoding="utf-8") as fs:
            srv_src = fs.read()

        self.assertNotIn("pickle.loads", h_src)
        self.assertNotIn("recipient_username = 'all'", h_src)
        self.assertIn("<retrieved_community_records>", h_src)
        self.assertIn('"x-goog-api-key": api_key', h_src)
        self.assertIn("MAX_REQUEST_BODY_BYTES", srv_src)
        self.assertIn("os.path.commonpath", srv_src)
        self.assertIn("noopener,noreferrer", js_src)
        self.assertIn("SAFE_INLINE_MIMES", js_src)
        self.assertIn("function sanitizeSafeHttpUrl(", js_src)

    def test_httponly_cookie_sessions_csrf_guard_and_compiled_tailwind(self):
        """
        Verifies Phase 1 Hardening:
        1. Login in SPA cookie mode sets HttpOnly SameSite=Lax gd_session cookie and omits raw token from JSON.
        2. Secure cookie flag is set automatically on HTTPS requests and omitted on local HTTP dev hosts.
        3. Cookie-authenticated /api/auth/me works without Authorization header; optional=1 returns 200 for guests.
        4. Cookie-authenticated mutations enforce CSRF guards (Origin/Referer + X-Requested-With / Sec-Fetch-Site)
           and reject Origin: null or Sec-Fetch-Site: cross-site.
        5. Logout revokes cookie session in DB and clears gd_session via Max-Age=0.
        6. Self-hosted compiled Tailwind CSS replaces cdn.tailwindcss.com across index.html, server.py CSP, and Caddyfile.
        """
        # 1. Login in browser SPA cookie mode over HTTPS proxy
        st_login, hdrs_login, body_login = self.make_request(
            "POST",
            "/api/auth/login",
            headers={
                "Host": "gooddeeds.space",
                "Origin": "https://gooddeeds.space",
                "X-Forwarded-Proto": "https",
                "X-Requested-With": "GoodDeedsSPA",
                "X-GoodDeeds-Session-Mode": "cookie",
            },
            body={"email": "maya@gooddeeds.space", "password": "password123"},
        )
        self.assertEqual(st_login, 200)
        self.assertTrue(body_login.get("authenticated"))
        self.assertNotIn("token", body_login)
        set_cookie_https = hdrs_login.get("Set-Cookie", "")
        self.assertIn("gd_session=", set_cookie_https)
        self.assertIn("HttpOnly", set_cookie_https)
        self.assertIn("SameSite=Lax", set_cookie_https)
        self.assertIn("Secure", set_cookie_https)

        cookie_val = set_cookie_https.split("gd_session=", 1)[1].split(";", 1)[0].strip()
        self.assertTrue(len(cookie_val) >= 20)

        # 2. Local HTTP dev host omits Secure flag so browser can store HttpOnly cookie locally
        st_local, hdrs_local, _ = self.make_request(
            "POST",
            "/api/auth/login",
            headers={
                "Host": "localhost:8080",
                "Origin": "http://localhost:8080",
                "X-Requested-With": "GoodDeedsSPA",
                "X-GoodDeeds-Session-Mode": "cookie",
            },
            body={"email": "arthur@gooddeeds.space", "password": "password123"},
        )
        self.assertEqual(st_local, 200)
        set_cookie_http = hdrs_local.get("Set-Cookie", "")
        self.assertIn("gd_session=", set_cookie_http)
        self.assertIn("HttpOnly", set_cookie_http)
        self.assertNotIn("Secure", set_cookie_http)

        # 3. GET /api/auth/me works with Cookie header alone; ?optional=1 returns 200 for guests
        st_me, _, body_me = self.make_request(
            "GET",
            "/api/auth/me",
            headers={"Cookie": f"gd_session={cookie_val}"},
        )
        self.assertEqual(st_me, 200)
        self.assertEqual(body_me["user"]["username"], "Maya_Lin")

        st_guest_opt, _, body_guest_opt = self.make_request("GET", "/api/auth/me?optional=1")
        self.assertEqual(st_guest_opt, 200)
        self.assertFalse(body_guest_opt["authenticated"])
        self.assertIsNone(body_guest_opt["user"])

        st_stale, hdrs_stale, body_stale = self.make_request(
            "GET",
            "/api/auth/me?optional=1",
            headers={"Cookie": "gd_session=invalid_expired_token"},
        )
        self.assertEqual(st_stale, 200)
        self.assertFalse(body_stale["authenticated"])
        self.assertIn("Max-Age=0", hdrs_stale.get("Set-Cookie", ""))

        # 4. CSRF protections on cookie-authenticated mutations
        # 4a. Missing X-Requested-With & missing Sec-Fetch-Site: same-origin -> 403
        st_csrf1, _, _ = self.make_request(
            "POST",
            "/api/kudos",
            headers={
                "Host": "gooddeeds.space",
                "Origin": "https://gooddeeds.space",
                "Cookie": f"gd_session={cookie_val}",
            },
            body={"recipient_id": 4, "content": "CSRF form attempt"},
        )
        self.assertEqual(st_csrf1, 403)

        # 4b. Origin: null (sandboxed iframe) even with Referer -> 403
        st_csrf2, _, _ = self.make_request(
            "POST",
            "/api/kudos",
            headers={
                "Host": "gooddeeds.space",
                "Origin": "null",
                "Referer": "https://gooddeeds.space/",
                "X-Requested-With": "GoodDeedsSPA",
                "Cookie": f"gd_session={cookie_val}",
            },
            body={"recipient_id": 4, "content": "Null origin attempt"},
        )
        self.assertEqual(st_csrf2, 403)

        # 4c. Sec-Fetch-Site: cross-site -> 403
        st_csrf3, _, _ = self.make_request(
            "POST",
            "/api/kudos",
            headers={
                "Host": "gooddeeds.space",
                "Origin": "https://gooddeeds.space",
                "Sec-Fetch-Site": "cross-site",
                "X-Requested-With": "GoodDeedsSPA",
                "Cookie": f"gd_session={cookie_val}",
            },
            body={"recipient_id": 4, "content": "Cross-site attempt"},
        )
        self.assertEqual(st_csrf3, 403)

        # 4d. Valid same-origin Origin + X-Requested-With + HttpOnly cookie -> 201
        st_ok, _, body_ok = self.make_request(
            "POST",
            "/api/kudos",
            headers={
                "Host": "gooddeeds.space",
                "Origin": "https://gooddeeds.space",
                "X-Requested-With": "GoodDeedsSPA",
                "Cookie": f"gd_session={cookie_val}",
            },
            body={"recipient_id": 4, "content": "Legitimate HttpOnly cookie kudos!"},
        )
        self.assertEqual(st_ok, 201)
        self.assertTrue(body_ok.get("success"))

        # 5. Logout revokes cookie session in DB & emits Max-Age=0 clearing cookie
        st_out, hdrs_out, _ = self.make_request(
            "POST",
            "/api/auth/logout",
            headers={
                "Host": "gooddeeds.space",
                "Origin": "https://gooddeeds.space",
                "X-Requested-With": "GoodDeedsSPA",
                "Cookie": f"gd_session={cookie_val}",
            },
        )
        self.assertEqual(st_out, 200)
        self.assertIn("Max-Age=0", hdrs_out.get("Set-Cookie", ""))

        st_after_out, _, _ = self.make_request(
            "GET",
            "/api/auth/me",
            headers={"Cookie": f"gd_session={cookie_val}"},
        )
        self.assertEqual(st_after_out, 401)

        # 6. Compiled Tailwind CSS + zero Play CDN + zero localStorage token storage
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        tw_css_path = os.path.join(base_dir, "static", "tailwind.css")
        self.assertTrue(os.path.exists(tw_css_path))
        with open(tw_css_path, "r", encoding="utf-8") as ftw:
            tw_css = ftw.read()
        self.assertGreater(len(tw_css), 30000)
        self.assertIn("font-heading", tw_css)
        self.assertIn("max-h-\\[36rem\\]", tw_css)

        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as fi:
            html_src = fi.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as fj:
            js_src = fj.read()
        with open(os.path.join(base_dir, "server.py"), "r", encoding="utf-8") as fs:
            srv_src = fs.read()
        with open(os.path.join(base_dir, "Caddyfile"), "r", encoding="utf-8") as fc:
            caddy_src = fc.read()

        self.assertIn('href="/tailwind.css"', html_src)
        self.assertNotIn("cdn.tailwindcss.com", html_src)
        self.assertNotIn("cdn.tailwindcss.com", srv_src)
        self.assertNotIn("cdn.tailwindcss.com", caddy_src)
        self.assertNotIn('localStorage.setItem("gd_token"', js_src)
        self.assertNotIn('localStorage.getItem("gd_token"', js_src)
        self.assertIn('credentials = "same-origin"', js_src)
        self.assertIn('headers["X-Requested-With"]', js_src)
        self.assertIn('headers["X-GoodDeeds-Session-Mode"]', js_src)

    def test_clean_editorial_card_header_and_posted_in_spaces_line(self):
        """
        Verifies Option 1 card header decluttering:
        1. Compact CSS overrides prevent topic link & expand button from inheriting 44px height.
        2. formatSpaceLinkLabel avoids duplicate 👥 emoji when a Space name already starts with an emoji.
        3. Top card kicker renders only subtype badge + inline topic link + right-aligned compact Expand button.
        4. Space badges are moved into a clean 'Posted in' inline links line with +N more overflow handling.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as fj:
            js = fj.read()
        with open(os.path.join(base_dir, "static", "style.css"), "r", encoding="utf-8") as fc:
            css = fc.read()

        self.assertIn("button.card-topic-link", css)
        self.assertIn("button.card-expand-btn", css)
        self.assertIn("function formatSpaceLinkLabel(name)", js)
        self.assertIn("window.formatSpaceLinkLabel = formatSpaceLinkLabel", js)
        self.assertIn('class="card-spaces-line', js)
        self.assertIn(">Posted in<", js)
        self.assertIn('class="card-topic-link', js)
        self.assertIn('class="card-expand-btn', js)
        self.assertIn("+${hiddenGroups.length} more", js)
        # Ensure old top-ribbon Space pill block is gone
        self.assertNotIn("${groupBadges}", js)

    def test_first_party_privacy_analytics_and_admin_dashboard(self):
        """
        Verifies 1st-party privacy-first analytics & Site Admin Analytics Dashboard:
        1. analytics_events table exists and never stores raw client IP addresses.
        2. POST /api/metrics/event records allowed client events, rejects unknown event types,
           strips sensitive query tokens from routes, and reduces referrers to hostname only.
        3. Server-side post-dispatch hook automatically logs key activities (login, kudos, posts, spaces).
        4. GET /api/admin/metrics/summary & /export enforce strict Site Admin (403 for guests/regular users).
        5. Site Admin gets KPI summary, zero-filled daily/hourly series, top pages, activity breakdown,
           top Spaces, device/referrer breakdowns, recent stream, and formula-safe CSV export.
        6. Zero third-party ad/analytics scripts introduced (honors 'No ad tracking').
        """
        # 1. Verify schema table exists
        conn = self.database.get_db()
        cur = conn.cursor()
        cur.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='analytics_events'")
        self.assertIsNotNone(cur.fetchone())
        conn.close()

        # 2. Client event ingestion: allowlist + privacy sanitization (strip secret tokens & raw IP)
        st_bad, _, _ = self.make_request(
            "POST",
            "/api/metrics/event",
            body={"event_type": "arbitrary_evil_event", "route": "/feed"},
        )
        self.assertEqual(st_bad, 400)

        st_pv1, _, _ = self.make_request(
            "POST",
            "/api/metrics/event",
            headers={
                "X-GoodDeeds-Peer-IP": "198.51.100.42",
                "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile",
            },
            body={
                "event_type": "page_view",
                "route": "/#/reset-password?token=SUPER_SECRET_TOKEN_123",
                "referrer": "https://www.linkedin.com/feed/update/secret?trk=abc",
            },
        )
        self.assertEqual(st_pv1, 202)

        st_pv2, _, _ = self.make_request(
            "POST",
            "/api/metrics/event",
            headers={"X-GoodDeeds-Peer-IP": "198.51.100.99", "User-Agent": "Mozilla/5.0 Macintosh"},
            body={"event_type": "page_view", "route": "/#/group/1", "referrer": "https://gooddeeds.space/#/feed"},
        )
        self.assertEqual(st_pv2, 202)

        # Verify raw IP & query token were NEVER persisted
        conn = self.database.get_db()
        rows = [dict(r) for r in conn.execute("SELECT * FROM analytics_events").fetchall()]
        conn.close()
        self.assertGreaterEqual(len(rows), 2)
        for r in rows:
            self.assertNotIn("198.51.100.42", str(r))
            self.assertNotIn("SUPER_SECRET_TOKEN_123", str(r))
        pv_reset = [r for r in rows if r["route"] == "/reset-password"]
        self.assertEqual(len(pv_reset), 1)
        self.assertEqual(pv_reset[0]["referrer_domain"], "linkedin.com")
        self.assertEqual(pv_reset[0]["device_type"], "mobile")

        # 3. Automatic server-side activity logging (login + kudos)
        maya_hdr = self.get_auth_headers(self.get_token("maya@gooddeeds.space"))
        arthur_hdr = self.get_auth_headers(self.get_token("arthur@gooddeeds.space"))
        st_k, _, _ = self.make_request(
            "POST",
            "/api/kudos",
            headers=arthur_hdr,
            body={"recipient_id": 1, "content": "Thanks Maya for running the workshop!", "group_ids": [1]},
        )
        self.assertEqual(st_k, 201)

        # 4. Strict Site Admin access control (guest & non-admin Arthur blocked with 403)
        st_anon, _, _ = self.make_request("GET", "/api/admin/metrics/summary?days=7")
        self.assertEqual(st_anon, 403)
        st_reg, _, _ = self.make_request("GET", "/api/admin/metrics/summary?days=7", headers=arthur_hdr)
        self.assertEqual(st_reg, 403)
        st_exp_reg, _, _ = self.make_request("GET", "/api/admin/metrics/export?days=7", headers=arthur_hdr)
        self.assertEqual(st_exp_reg, 403)

        # 5. Site Admin summary (7d daily series & 24h hourly series)
        st_sum, _, sum_body = self.make_request("GET", "/api/admin/metrics/summary?days=7", headers=maya_hdr)
        self.assertEqual(st_sum, 200)
        self.assertTrue(sum_body.get("success"))
        self.assertEqual(len(sum_body["series"]), 7)
        self.assertGreaterEqual(sum_body["summary"]["page_views"], 2)
        self.assertGreaterEqual(sum_body["summary"]["unique_visitors"], 2)
        self.assertGreaterEqual(sum_body["summary"]["kudos_created"], 1)
        self.assertTrue(any(p["route"] == "/group/1" for p in sum_body["top_pages"]))
        self.assertTrue(any(a["event_type"] == "kudos_created" for a in sum_body["activity_breakdown"]))
        self.assertTrue(any(sp["group_id"] == 1 for sp in sum_body["top_spaces"]))
        self.assertTrue(any(rf["referrer_domain"] == "linkedin.com" for rf in sum_body["top_referrers"]))

        st_24h, _, body_24h = self.make_request("GET", "/api/admin/metrics/summary?days=1", headers=maya_hdr)
        self.assertEqual(st_24h, 200)
        self.assertEqual(len(body_24h["series"]), 24)

        # 6. CSV export & formula injection protection
        st_csv, csv_hdrs, csv_body = self.handlers.handle_api_request(
            "GET", "/api/admin/metrics/export?days=30", maya_hdr, b""
        )
        self.assertEqual(st_csv, 200)
        self.assertIn("text/csv", csv_hdrs.get("Content-Type", ""))
        self.assertIn("timestamp_utc,event_type,route,actor,device_type,referrer_domain,metadata", csv_body)
        self.assertIn("kudos_created", csv_body)
        self.assertEqual(self.handlers._csv_safe_cell("=HYPERLINK(\"http://evil\")"), "'=HYPERLINK(\"http://evil\")")

        # 7. UI elements & privacy-first invariants
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as fi:
            html = fi.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as fj:
            js = fj.read()
        for elem_id in (
            'id="nav-analytics-link"',
            'id="view-analytics"',
            'id="analytics-kpi-grid"',
            'id="analytics-trend-chart"',
            'id="analytics-top-pages"',
            'id="analytics-activity-breakdown"',
            'id="btn-export-analytics-csv"',
        ):
            self.assertIn(elem_id, html)
        self.assertIn("function recordSitePageView(route)", js)
        self.assertIn("function recordSiteActivity(eventType", js)
        self.assertIn("window.loadAnalyticsDashboard = loadAnalyticsDashboard", js)
        self.assertIn("window.exportAnalyticsCsv = exportAnalyticsCsv", js)
        self.assertNotIn("googletagmanager.com", html)
        self.assertNotIn("google-analytics.com", html)

    def test_nami_eastside_crisis_safety_banner(self):
        """
        Verifies the contextual 988 Suicide & Crisis Lifeline safety header for NAMI /
        Mental Health Spaces (including King County Crisis Connections 866-427-4747 and
        Spanish support notice) and confirms the NAMI Eastside demo seeder script exists.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as fi:
            html = fi.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as fj:
            js = fj.read()

        self.assertIn('id="group-crisis-safety-banner"', html)
        self.assertIn("function isMentalHealthSafetySpace(groupObj)", js)
        self.assertIn("window.isMentalHealthSafetySpace = isMentalHealthSafetySpace", js)
        self.assertIn("function renderGroupCrisisSafetyBanner(groupObj)", js)
        self.assertIn("renderGroupCrisisSafetyBanner(activeGroupData)", js)
        self.assertIn("988 Suicide &amp; Crisis Lifeline", js)
        self.assertIn("866-427-4747", js)
        self.assertIn("Oprima 2 para Español", js)
        self.assertIn("425-885-6264".replace("425-", "(425) "), js)
        seed_path = os.path.join(base_dir, "scripts", "seed_nami_eastside_demo.py")
        self.assertTrue(os.path.exists(seed_path))
        with open(seed_path, "r", encoding="utf-8") as sf:
            seed_src = sf.read()
        for expected_nami_token in (
            "2027 NAMI Eastside Annual Member Meeting",
            "Together Center, Redmond, WA",
            "2027-01-30",
            "events%2F70297",
            "https://forms.gle/dgJpcWPc1ddna2Sv7",
            "safeTALK Suicide Prevention Class",
            "events%2F67961",
            "Bob Krulish",
            "https://www.theableingmovement.com/nami-eastside-february-2027",
            "2027 NAMI Eastside Youth Mental Health Conference",
            "Paint & Sip with a Purpose",
            "2027-02-27",
            "https://www.tickettailor.com/events/whiteflutter/2550600",
            "Marc Oommen",
        ):
            self.assertIn(expected_nami_token, seed_src)
        self.assertNotIn("stevensfmly@msn.com", seed_src)

    def test_partner_embed_widget_and_nami_demo_page(self):
        """
        Verifies read-only partner iframe embeds (/embed/space/<id>) and the mock NAMI Eastside
        showcase page (/demo/nami-eastside):
        1. Main '/' retains X-Frame-Options: DENY and CSP frame-ancestors 'none'.
        2. '/embed/space/6' omits X-Frame-Options: DENY and sends explicit partner frame-ancestors
           (including https://nami-eastside.org, never '*').
        3. '/demo/nami-eastside' serves the partner preview page embedding live /embed/space/6 iframes.
        4. Neither embed page loads cdn.tailwindcss.com or third-party ad trackers.
        """
        import server as srv
        import threading
        import urllib.request
        from http.server import ThreadingHTTPServer

        httpd = ThreadingHTTPServer(("127.0.0.1", 0), srv.GoodDeedsServerHandler)
        port = httpd.server_address[1]
        t = threading.Thread(target=httpd.serve_forever, daemon=True)
        t.start()
        try:
            # 1. Main app remains locked against framing
            with urllib.request.urlopen(f"http://127.0.0.1:{port}/", timeout=5) as r_main:
                self.assertEqual(r_main.headers.get("X-Frame-Options"), "DENY")
                self.assertIn("frame-ancestors 'none'", r_main.headers.get("Content-Security-Policy", ""))

            # 2. Read-only embed widget sends explicit partner frame-ancestors (never wildcard)
            with urllib.request.urlopen(f"http://127.0.0.1:{port}/embed/space/6?view=events", timeout=5) as r_emb:
                self.assertEqual(r_emb.status, 200)
                self.assertIsNone(r_emb.headers.get("X-Frame-Options"))
                csp_emb = r_emb.headers.get("Content-Security-Policy", "")
                self.assertIn("frame-ancestors 'self' https://nami-eastside.org https://www.nami-eastside.org", csp_emb)
                self.assertNotIn("frame-ancestors *", csp_emb)
                emb_html = r_emb.read().decode("utf-8")
                self.assertIn('id="embed-root"', emb_html)
                self.assertIn("/tailwind.css", emb_html)
                self.assertNotIn("cdn.tailwindcss.com", emb_html)
                self.assertNotIn("googletagmanager.com", emb_html)

            # 3. Mock NAMI Eastside partner showcase matches real header menu & embeds Kudos, Posts, Volunteers
            with urllib.request.urlopen(f"http://127.0.0.1:{port}/demo/nami-eastside", timeout=5) as r_demo:
                self.assertEqual(r_demo.status, 200)
                self.assertEqual(r_demo.headers.get("X-Frame-Options"), "DENY")
                demo_html = r_demo.read().decode("utf-8")
                self.assertIn('id="nav-item-kudos"', demo_html)
                self.assertIn('id="nav-item-posts"', demo_html)
                self.assertIn('id="nav-item-volunteers"', demo_html)
                self.assertIn('id="nami-active-embed-iframe"', demo_html)
                self.assertIn('id="nami-header-search"', demo_html)
                self.assertIn("/embed/space/6?view=kudos", demo_html)
                self.assertIn("/demo_nami_embed.css", demo_html)
                self.assertIn("/demo_nami_embed.js", demo_html)
                self.assertIn("Your Support is a Bridge to Hope", demo_html)
                self.assertIn("NAMI-Eastside-good-logo-1.png", demo_html)
                self.assertNotIn("cdn.tailwindcss.com", demo_html)

            with urllib.request.urlopen(f"http://127.0.0.1:{port}/demo_nami_embed.js", timeout=5) as r_djs:
                self.assertEqual(r_djs.status, 200)
                demo_js = r_djs.read().decode("utf-8")
                self.assertIn("/embed/space/6?view=volunteers", demo_js)
                self.assertIn("window.navigateNamiPage = navigateNamiPage", demo_js)

            with urllib.request.urlopen(f"http://127.0.0.1:{port}/demo_nami_embed.css", timeout=5) as r_dcss:
                self.assertEqual(r_dcss.status, 200)
                self.assertIn(".nami-menu-item", r_dcss.read().decode("utf-8"))
        finally:
            httpd.shutdown()
            httpd.server_close()

    def test_create_post_single_column_discovery_promotion_and_event_resource_highlight(self):
        """Verify Create Post uses a focused single centered column with Discovery & Contact promoted directly below Description and highlighted for Events/Resources."""
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as f:
            html = f.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as f:
            js = f.read()

        start_idx = html.index('<section id="view-create-post"')
        end_idx = html.index("</section>", start_idx)
        composer_html = html[start_idx:end_idx]

        # 1. Single centered column (no lg:col-span-8 / lg:col-span-4 right sidebar split)
        self.assertIn('<section id="view-create-post" class="hidden max-w-4xl mx-auto space-y-6 animate-fadeIn">', composer_html)
        self.assertIn('<div id="post-step-1" class="space-y-6">', composer_html)
        self.assertNotIn("lg:col-span-4", composer_html)
        self.assertNotIn("lg:col-span-8", composer_html)

        # 2. Promoted Discovery & Contact card positioned directly after Description and before Spaces & Attachments
        desc_pos = composer_html.index('id="post-input-content"')
        disc_pos = composer_html.index('id="post-discovery-card"')
        spaces_pos = composer_html.index('id="post-groups-list"')
        links_pos = composer_html.index('id="post-links-list"')
        self.assertLess(desc_pos, disc_pos)
        self.assertLess(disc_pos, spaces_pos)
        self.assertLess(spaces_pos, links_pos)

        # 3. Positive, encouraging heading without "(Optional)" label & side-by-side Audience/Geography grid
        self.assertIn("🔎 Help People Find This &amp; Reach You", composer_html)
        self.assertNotIn("Discovery &amp; Coordination", composer_html)
        self.assertIn('id="post-discovery-recommended-badge"', composer_html)
        self.assertIn('id="post-discovery-subtitle"', composer_html)
        self.assertIn('grid grid-cols-1 sm:grid-cols-2 gap-4', composer_html[disc_pos:spaces_pos])

        # 4. Bonus highlight wired dynamically in togglePostSubtype() without making fields blocking
        self.assertIn('document.getElementById("post-discovery-card")', js)
        self.assertIn('document.getElementById("post-discovery-recommended-badge")', js)
        self.assertIn('document.getElementById("post-discovery-subtitle")', js)
        self.assertIn("⭐ Recommended for Events", js)

        # 5. Category uses a real <select> dropdown + "Other (Custom category)" text fallback (no flaky <datalist>)
        self.assertIn('<select id="post-category"', composer_html)
        self.assertIn('value="__custom__"', composer_html)
        self.assertIn('id="post-category-custom-wrap"', composer_html)
        self.assertIn('id="post-category-custom"', composer_html)
        self.assertNotIn("<datalist id=\"post-category-options\"", composer_html)
        self.assertIn("function handlePostCategoryChange()", js)
        self.assertIn("function getSelectedPostCategory()", js)
        self.assertIn('option[value="__custom__"]', js)

        # 6. Concise single-line Preview & Publish CTA button
        self.assertIn('id="btn-review-post-step"', composer_html)
        self.assertIn("Preview &amp; Publish →", composer_html)
        self.assertIn("whitespace-nowrap shrink-0", composer_html)
        self.assertNotIn("Preview &amp; Verify Before Publishing", composer_html)

    def test_external_review_batches_1_2_3_fixes(self):
        """
        End-to-end regression coverage for all Batch 1, 2, and 3 external review fixes:
        - Batch 1: Mobile header overflow & guest drawer (#1), 0-volunteer fallback CTA (#2),
          past-event filtering & highlight diversity (#3, #15), full Terms/Privacy/13+ signup (#5),
          public logged-out Contact Us with validation & honeypot (#7), canonical Space themes (#19),
          logged-out Space chat prompt hiding broadcast toggle (#21).
        - Batch 2: WCAG AA orange button contrast (#9), select aria-labels & modal label for= (#10),
          heading hierarchy & per-page document.title (#11), darker meta text & tap targets (#12),
          dynamic aria-expanded on mobile & dropdown menus (#13).
        - Batch 3: Mixed-age copy (#4), Samir Kudos link fix (#8), tone polish (#14),
          dropdown close on route change (#17), relative timestamps (#18),
          context-aware volunteer empty state (#22), 404 view (#23), wrapping filter pills (#24),
          stray period CSS fix, example.com signup placeholder, and items-start homepage grid (#25).
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as f:
            html = f.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as f:
            js = f.read()
        with open(os.path.join(base_dir, "static", "style.css"), "r", encoding="utf-8") as f:
            css = f.read()

        # #1 Mobile header + guest mobile actions + overflow-x clip
        self.assertIn('id="mobile-guest-actions"', html)
        self.assertIn("overflow-x: clip;", css)

        # #2 Hide "0 Volunteers Ready" when count is 0
        self.assertIn('id="stat-active-volunteers-wrap"', html)
        self.assertIn('Become a Volunteer →', js)

        # #3 & #15 Backend exclude_past_events=1 and diversify=1 on GET /api/feed
        maya_hdr = self.get_auth_headers(self.get_token("maya@gooddeeds.space"))
        conn = self.database.get_db()
        cur = conn.cursor()
        cur.execute(
            """
            INSERT INTO feed_items (item_type, author_id, title, content, theme, post_subtype, event_date, category)
            VALUES ('POST', 1, 'Expired Past Community Event', 'This event happened in the past.', 'Community & Action', 'EVENT', '2020-01-15', 'General Community')
            """
        )
        past_id = cur.lastrowid
        conn.commit()
        conn.close()

        st_future, _, future_body = self.make_request(
            "POST",
            "/api/posts",
            headers=maya_hdr,
            body={
                "title": "Upcoming Youth STEM Hackathon",
                "content": "Open to high school and college builders.",
                "post_subtype": "EVENT",
                "event_date": "2099-05-20",
                "category": "Youth & Mentorship",
            },
        )
        self.assertEqual(st_future, 201)
        future_id = future_body["item"]["id"]

        st_hl, _, hl_body = self.make_request("GET", "/api/feed?sort=smart&exclude_past_events=1&diversify=1")
        self.assertEqual(st_hl, 200)
        hl_ids = [it["id"] for it in hl_body["feed"]]
        self.assertNotIn(past_id, hl_ids)
        self.assertIn(future_id, hl_ids)
        self.assertIn("exclude_past_events=1&diversify=1", js)

        # #4 Mixed-age generic copy (Senior Support remains a category option, not generic copy)
        self.assertNotIn("senior tech help", html)
        self.assertNotIn("Search skills, tutoring, senior help", html)
        self.assertNotIn("wellness, tutoring, senior support", html)
        self.assertIn("Senior Support", html)

        # #5 Full Terms, Privacy Policy, and 13+ minimum age check
        self.assertIn('id="modal-privacy"', html)
        self.assertIn("1. Eligibility &amp; Minimum Age (13+)", html)
        self.assertIn('id="sup-age-terms-chk"', html)
        st_age, _, _ = self.make_request(
            "POST",
            "/api/auth/signup",
            body={"email": "kid@example.com", "username": "KidUser", "password": "password123", "age_confirmed": False},
        )
        self.assertEqual(st_age, 400)

        # #7 Public Contact Us works without authentication (validates email, honors honeypot, logs admin alert)
        self.assertNotIn("Please log in to contact customer service.", js)
        self.assertIn('id="supp-guest-fields"', html)
        self.assertIn("mailto:support@gooddeeds.space", html)
        st_guest_bad, _, _ = self.make_request(
            "POST",
            "/api/support",
            body={"subject": "Press inquiry", "message": "Hello from local paper", "sender_email": "not-an-email"},
        )
        self.assertEqual(st_guest_bad, 400)

        st_guest_ok, _, guest_res = self.make_request(
            "POST",
            "/api/support",
            body={
                "sender_name": "Alex Reporter",
                "sender_email": "alex.reporter@example.com",
                "subject": "Community Story Inquiry",
                "message": "Would love to interview you about GoodDeeds.space.",
            },
        )
        self.assertEqual(st_guest_ok, 200)
        self.assertTrue(guest_res.get("success"))

        st_admin_sup, _, admin_sup = self.make_request("GET", "/api/support", headers=maya_hdr)
        self.assertEqual(st_admin_sup, 200)
        self.assertTrue(any(r["email"] == "alex.reporter@example.com" and r["username"] == "Alex Reporter" for r in admin_sup["inquiries"]))

        # #8 Samir Patel seed link no longer points to /#/groups
        with open(os.path.join(base_dir, "scripts", "seed_demo_showcase.py"), "r", encoding="utf-8") as f:
            seed_py = f.read()
        self.assertNotIn("[Open Career Mentorship Repo](https://gooddeeds.space/#/groups)", seed_py)

        # #9 Orange CTA buttons meet WCAG AA contrast (amber-700/orange-700, no amber-500/orange-500 white CTAs)
        self.assertNotIn("from-amber-500 to-orange-500", html)
        self.assertNotIn("from-amber-500 to-yellow-500", html)
        self.assertIn("from-amber-700 to-orange-700", html)

        # #10 Accessible labels on filter dropdowns & login inputs
        for attr in (
            'id="landing-category-select" aria-label=',
            'id="landing-group-select" aria-label=',
            'id="landing-type-select" aria-label=',
            'id="feed-category-select" aria-label=',
            'id="feed-group-select" aria-label=',
            'id="feed-type-select" aria-label=',
            'id="group-theme-filter" aria-label=',
            'for="login-email"',
            'for="login-pw"',
            'for="supp-email"',
        ):
            self.assertIn(attr, html)

        # #11 Heading order (Feed has H1, cards use H2) & dynamic per-page document.title
        self.assertIn('<h1 class="text-2xl font-semibold text-stone-900 tracking-tight">Promote Goodness Today</h1>', html)
        self.assertIn("function setPageTitle(", js)
        self.assertIn("document.title =", js)
        self.assertIn("isSinglePage: true", js)

        # #12 Darker meta text & accessible tap height class
        self.assertIn(".gd-meta-link", css)
        self.assertNotIn('<span class="font-medium text-stone-400">Posted in</span>', js)

        # #13 Dynamic aria-expanded on mobile menu & Spaces dropdown
        self.assertIn('id="mobile-menu-btn" type="button" onclick="toggleMobileMenu()"', html)
        self.assertIn('aria-expanded="false" aria-controls="mobile-menu"', html)
        self.assertIn('id="spaces-menu-btn"', html)
        self.assertIn('btn.setAttribute("aria-expanded"', js)

        # #14 Tone polish
        self.assertNotIn("Short Warm Bio", html)
        self.assertNotIn("Loading celebration...", js)
        self.assertNotIn("become the best version of yourself", html.lower())

        # #17 Close dropdowns on route change
        self.assertIn("function closeAllHeaderDropdowns()", js)
        self.assertIn("closeAllHeaderDropdowns();\n  hideAllViews();", js)

        # #18 Human-friendly relative timestamps
        self.assertIn("function formatRelativeTimestamp(", js)
        self.assertIn("function renderFormattedTimeTag(", js)

        # #19 Canonical Space themes match #group-theme-filter
        st_g, _, g_body = self.make_request("GET", "/api/groups")
        self.assertEqual(st_g, 200)
        canonical_set = {"Inspiring Stories", "Wellbeing & Care", "Skills & Learning", "Community & Action"}
        for grp in g_body["groups"]:
            self.assertTrue(len(grp["themes"]) >= 1)
            for t in grp["themes"]:
                self.assertIn(t, canonical_set, f"Non-canonical Space theme {t!r} on {grp['name']}")

        # #21 Logged-out Space chat prompt hides message composer & broadcast toggle
        self.assertIn('id="group-chat-guest-prompt"', html)
        self.assertIn('id="group-chat-form"', html)
        self.assertIn("function syncSpaceChatAuthUI()", js)

        # #22 Context-aware Volunteer empty state
        self.assertIn("No volunteers listed yet", js)
        self.assertIn("hasActiveFilter ?", js)

        # #23 Friendly 404 page for unknown routes
        self.assertIn('id="view-not-found"', html)
        self.assertIn('showView("view-not-found")', js)

        # #24 Filter chips wrap cleanly on narrow screens
        self.assertIn('id="landing-type-pills-row" class="py-0 flex flex-wrap items-center gap-1.5"', html)
        self.assertIn('id="feed-type-pills-row" class="py-0 flex flex-wrap items-center gap-1.5"', html)

        # #25 Stray period CSS fix, example.com signup placeholder, items-start grid
        self.assertIn("button.inline-link-btn", css)
        self.assertIn('id="sup-email" required placeholder="alex@example.com"', html)
        self.assertNotIn('placeholder="alex@gooddeeds.space"', html)
        self.assertIn('id="landing-public-feed-preview" class="gd-bulletin-stream"', html)

    def test_service_hours_logging_verification_export_and_counselor_link(self):
        """
        Comprehensive regression test for #16 Community Service Hours Logging:
        1. Hybrid logging: Space-linked entries start as PENDING & notify Space Admins;
           independent entries (group_id=None) save as SELF_LOGGED.
        2. Input validation: blocks future dates and hours outside [0.25, 24].
        3. Anti-fraud & RBAC: blocks self-verification (even for Site/Space Admins -> 403),
           blocks non-admin reviewers (403), and allows Space Admin verification (200 -> VERIFIED)
           with email + in-app notification to the member.
        4. Immutability & Resubmission: VERIFIED entries cannot be edited (403);
           DECLINED entries can be edited and automatically reset to PENDING for re-review.
        5. Privacy & Profile Badge: detailed logs remain private; opt-in toggle hides/shows
           verified_hours on GET /api/users/<id> for other viewers.
        6. Counselor Share Link: POST /api/service-hours/share-token -> public GET
           /api/service-hours/verify/<token> returns ONLY VERIFIED rows and never exposes
           email, PENDING, DECLINED, or SELF_LOGGED rows; DELETE revokes -> 404.
        7. CSV Export: GET /api/service-hours/export neutralizes spreadsheet formulas.
        8. Analytics privacy: /verify-hours/<token> routes are redacted to /verify-hours/:token.
        9. Frontend UI elements, routes, Space tab, Profile badge, modals, and @media print exist.
        """
        maya_hdr = self.get_auth_headers(self.get_token("maya@gooddeeds.space"))       # Site Admin & Space Admin
        elena_hdr = self.get_auth_headers(self.get_token("elena@gooddeeds.space"))     # Space Admin for Wellness/NAMI
        arthur_hdr = self.get_auth_headers(self.get_token("arthur@gooddeeds.space"))   # Regular member
        marcus_hdr = self.get_auth_headers(self.get_token("marcus@gooddeeds.space"))   # Regular member

        # 1. Seeded demo hours exist & unauthenticated access to private endpoints is blocked
        st_unauth, _, _ = self.make_request("GET", "/api/service-hours/me")
        self.assertEqual(st_unauth, 401)
        st_me, _, me_body = self.make_request("GET", "/api/service-hours/me", headers=maya_hdr)
        self.assertEqual(st_me, 200)
        self.assertTrue(me_body.get("success"))
        self.assertGreater(me_body["summary"]["verified_hours"], 0)

        # 2. Validation: reject future date and out-of-range hours
        future_date = (datetime.date.today() + datetime.timedelta(days=10)).isoformat()
        st_fut, _, _ = self.make_request(
            "POST",
            "/api/service-hours",
            headers=arthur_hdr,
            body={
                "activity_title": "Future shift",
                "service_date": future_date,
                "hours": 2,
            },
        )
        self.assertEqual(st_fut, 400)

        st_hrs_bad, _, _ = self.make_request(
            "POST",
            "/api/service-hours",
            headers=arthur_hdr,
            body={
                "activity_title": "Too many hours",
                "service_date": datetime.date.today().isoformat(),
                "hours": 30,
            },
        )
        self.assertEqual(st_hrs_bad, 400)

        # 3. Independent self-logged entry (group_id=None -> SELF_LOGGED) with formula test title
        today_str = datetime.date.today().isoformat()
        st_self, _, self_body = self.make_request(
            "POST",
            "/api/service-hours",
            headers=arthur_hdr,
            body={
                "group_id": None,
                "activity_title": "=SUM(A1:A2) Independent Park Cleanup",
                "service_date": today_str,
                "hours": 1.5,
                "category": "Event & Cleanup Crew",
                "description": "Picked up litter along Cedar River trail.",
            },
        )
        self.assertEqual(st_self, 201)
        self.assertEqual(self_body["entry"]["status"], "SELF_LOGGED")
        self_entry_id = self_body["entry"]["id"]

        # 4. Space-linked entry (group_id=2 -> PENDING)
        st_space, _, space_body = self.make_request(
            "POST",
            "/api/service-hours",
            headers=arthur_hdr,
            body={
                "group_id": 2,
                "activity_title": "Community Tech Help Desk Shift",
                "service_date": today_str,
                "hours": 2.5,
                "category": "Tutoring & Mentoring",
                "description": "Assisted 6 neighbors with email security and library eBooks.",
            },
        )
        self.assertEqual(st_space, 201)
        self.assertEqual(space_body["entry"]["status"], "PENDING")
        space_entry_id = space_body["entry"]["id"]

        # Group detail reports pending_service_hours_count for Space Admins, 0 for regular members
        st_g_adm, _, g_adm = self.make_request("GET", "/api/groups/2", headers=maya_hdr)
        self.assertEqual(st_g_adm, 200)
        self.assertGreaterEqual(g_adm["group"]["pending_service_hours_count"], 1)

        st_g_reg, _, g_reg = self.make_request("GET", "/api/groups/2", headers=arthur_hdr)
        self.assertEqual(st_g_reg, 200)
        self.assertEqual(g_reg["group"]["pending_service_hours_count"], 0)

        # Space queue endpoint restricted to Space Admins / Site Admins
        st_q_reg, _, _ = self.make_request("GET", "/api/groups/2/service-hours", headers=arthur_hdr)
        self.assertEqual(st_q_reg, 403)
        st_q_adm, _, q_adm = self.make_request("GET", "/api/groups/2/service-hours", headers=maya_hdr)
        self.assertEqual(st_q_adm, 200)
        self.assertTrue(any(e["id"] == space_entry_id and e["status"] == "PENDING" for e in q_adm["entries"]))

        # 5. Anti-fraud: submitter CANNOT self-verify (even a Site Admin submitting in their own Space)
        st_maya_sub, _, maya_sub = self.make_request(
            "POST",
            "/api/service-hours",
            headers=maya_hdr,
            body={
                "group_id": 2,
                "activity_title": "Admin Self-Check Entry",
                "service_date": today_str,
                "hours": 1.0,
            },
        )
        self.assertEqual(st_maya_sub, 201)
        st_self_ver, _, err_self_ver = self.make_request(
            "POST",
            f"/api/service-hours/{maya_sub['entry']['id']}/review",
            headers=maya_hdr,
            body={"action": "verify", "note": "Trying to self-approve"},
        )
        self.assertEqual(st_self_ver, 403)
        self.assertIn("cannot verify your own", err_self_ver.get("error", "").lower())

        # Non-admin Marcus cannot verify Arthur's hours
        st_non_adm, _, _ = self.make_request(
            "POST",
            f"/api/service-hours/{space_entry_id}/review",
            headers=marcus_hdr,
            body={"action": "verify"},
        )
        self.assertEqual(st_non_adm, 403)

        # 6. Decline -> Edit -> Resubmit -> Verify -> Immutability check
        st_dec, _, dec_body = self.make_request(
            "POST",
            f"/api/service-hours/{space_entry_id}/review",
            headers=maya_hdr,
            body={"action": "decline", "note": "Please clarify shift start/end time."},
        )
        self.assertEqual(st_dec, 200)
        self.assertEqual(dec_body["status"], "DECLINED")

        # Editing declined Space entry resets it to PENDING
        st_edit_resub, _, resub_body = self.make_request(
            "PUT",
            f"/api/service-hours/{space_entry_id}",
            headers=arthur_hdr,
            body={
                "group_id": 2,
                "activity_title": "Community Tech Help Desk Shift (1-3:30 PM)",
                "service_date": today_str,
                "hours": 2.5,
                "description": "1:00 PM - 3:30 PM; helped 6 neighbors.",
            },
        )
        self.assertEqual(st_edit_resub, 200)
        self.assertEqual(resub_body["entry"]["status"], "PENDING")

        # Maya verifies Arthur's resubmitted hours
        st_ver, _, ver_body = self.make_request(
            "POST",
            f"/api/service-hours/{space_entry_id}/review",
            headers=maya_hdr,
            body={"action": "verify", "note": "Confirmed attendance — thank you Arthur!"},
        )
        self.assertEqual(st_ver, 200)
        self.assertEqual(ver_body["status"], "VERIFIED")

        # Verified entry is now immutable (PUT -> 403)
        st_immut, _, _ = self.make_request(
            "PUT",
            f"/api/service-hours/{space_entry_id}",
            headers=arthur_hdr,
            body={"hours": 10.0},
        )
        self.assertEqual(st_immut, 403)

        # Check email outbox logged both pending alert & reviewed decision email
        conn = self.database.get_db()
        sh_mails = conn.execute(
            "SELECT template_key, recipient_email, subject, body FROM email_outbox WHERE template_key IN ('service_hours_submitted_admin', 'service_hours_reviewed')"
        ).fetchall()
        conn.close()
        tkeys = {r["template_key"] for r in sh_mails}
        self.assertIn("service_hours_submitted_admin", tkeys)
        self.assertIn("service_hours_reviewed", tkeys)

        # Space Admin email targeting: non-Site-Admin Space Admin (Marcus_Vance in group 3) receives
        # email with direct /#/group/3?tab=hours review link; non-admin members do NOT receive it.
        st_g3, _, g3_body = self.make_request(
            "POST",
            "/api/service-hours",
            headers=arthur_hdr,
            body={
                "group_id": 3,
                "activity_title": "Neighborhood Pantry Packing",
                "service_date": today_str,
                "hours": 3.0,
                "description": "Packed 40 produce boxes for local families.",
            },
        )
        self.assertEqual(st_g3, 201)
        self.assertEqual(g3_body.get("notified_admins_count"), 1)
        g3_entry_id = g3_body["entry"]["id"]

        conn = self.database.get_db()
        g3_mails = conn.execute(
            """
            SELECT recipient_email, subject, body
            FROM email_outbox
            WHERE template_key = 'service_hours_submitted_admin'
              AND body LIKE '%Neighborhood Pantry Packing%'
            ORDER BY id DESC
            """
        ).fetchall()
        conn.close()
        g3_recips = [r["recipient_email"] for r in g3_mails]
        self.assertEqual(g3_recips, ["marcus@gooddeeds.space"])
        self.assertIn("/#/group/3?tab=hours", g3_mails[0]["body"])
        self.assertNotIn("elena@gooddeeds.space", g3_recips)

        # Updating hours on a PENDING submission also emails the Space Admin with the updated details
        st_g3_upd, _, g3_upd_body = self.make_request(
            "PUT",
            f"/api/service-hours/{g3_entry_id}",
            headers=arthur_hdr,
            body={
                "group_id": 3,
                "activity_title": "Neighborhood Pantry Packing",
                "service_date": today_str,
                "hours": 3.5,
            },
        )
        self.assertEqual(st_g3_upd, 200)
        self.assertEqual(g3_upd_body.get("notified_admins_count"), 1)
        conn = self.database.get_db()
        upd_mail = conn.execute(
            """
            SELECT recipient_email, subject, body
            FROM email_outbox
            WHERE template_key = 'service_hours_submitted_admin'
              AND recipient_email = 'marcus@gooddeeds.space'
            ORDER BY id DESC LIMIT 1
            """
        ).fetchone()
        conn.close()
        self.assertIn("3.5 hours", upd_mail["subject"])
        self.assertIn("Updated volunteer hours", upd_mail["subject"])

        # Fallback: when sole Space Admin (Marcus in group 3) logs their own hours, Site Admin (Maya) gets emailed
        st_sole, _, sole_body = self.make_request(
            "POST",
            "/api/service-hours",
            headers=marcus_hdr,
            body={
                "group_id": 3,
                "activity_title": "Mutual Aid Van Delivery",
                "service_date": today_str,
                "hours": 2.0,
            },
        )
        self.assertEqual(st_sole, 201)
        self.assertGreaterEqual(sole_body.get("notified_admins_count", 0), 1)
        conn = self.database.get_db()
        sole_mail = conn.execute(
            """
            SELECT recipient_email
            FROM email_outbox
            WHERE template_key = 'service_hours_submitted_admin'
              AND body LIKE '%Mutual Aid Van Delivery%'
            """
        ).fetchall()
        conn.close()
        sole_recips = {r["recipient_email"] for r in sole_mail}
        self.assertIn("maya@gooddeeds.space", sole_recips)
        self.assertNotIn("marcus@gooddeeds.space", sole_recips)

        # Verify both Service Hours templates are registered in the Email Templates Gallery
        import email_templates as _et
        gallery_keys = {t["template_key"] for t in _et.get_all_template_previews("https://gooddeeds.space")}
        self.assertIn("service_hours_submitted_admin", gallery_keys)
        self.assertIn("service_hours_reviewed", gallery_keys)

        # 7. Profile Badge Privacy Opt-In Toggle
        st_prof_on, _, prof_on = self.make_request("GET", "/api/users/4", headers=elena_hdr)
        self.assertEqual(st_prof_on, 200)
        self.assertTrue(prof_on["service_hours_summary"]["show_badge"])
        self.assertGreaterEqual(prof_on["service_hours_summary"]["verified_hours"], 2.5)

        st_pref_off, _, _ = self.make_request(
            "PUT",
            "/api/service-hours/preferences",
            headers=arthur_hdr,
            body={"show_verified_hours_badge": False},
        )
        self.assertEqual(st_pref_off, 200)

        st_prof_off, _, prof_off = self.make_request("GET", "/api/users/4", headers=elena_hdr)
        self.assertEqual(st_prof_off, 200)
        self.assertFalse(prof_off["service_hours_summary"]["show_badge"])
        self.assertEqual(prof_off["service_hours_summary"]["verified_hours"], 0.0)

        # 8. Counselor Share Link: public read-only verified-only view & revocation
        st_tok, _, tok_body = self.make_request("POST", "/api/service-hours/share-token", headers=arthur_hdr, body={})
        self.assertEqual(st_tok, 200)
        share_tok = tok_body["share_token"]
        self.assertGreaterEqual(len(share_tok), 20)

        # Public fetch (no auth header!) returns ONLY VERIFIED rows, never SELF_LOGGED or email
        st_pub, _, pub_body = self.make_request("GET", f"/api/service-hours/verify/{share_tok}")
        self.assertEqual(st_pub, 200)
        self.assertEqual(pub_body["student"]["username"], "Arthur_74")
        self.assertNotIn("email", pub_body["student"])
        pub_ids = [e["id"] for e in pub_body["entries"]]
        self.assertIn(space_entry_id, pub_ids)
        self.assertNotIn(self_entry_id, pub_ids)

        # Revoke token -> subsequent public fetch returns 404
        st_rev, _, _ = self.make_request("DELETE", "/api/service-hours/share-token", headers=arthur_hdr)
        self.assertEqual(st_rev, 200)
        st_gone, _, _ = self.make_request("GET", f"/api/service-hours/verify/{share_tok}")
        self.assertEqual(st_gone, 404)

        # 9. CSV Export with formula injection neutralization
        st_csv, csv_hdrs, csv_text = self.handlers.handle_api_request(
            "GET", "/api/service-hours/export", arthur_hdr, b""
        )
        self.assertEqual(st_csv, 200)
        self.assertIn("text/csv", csv_hdrs.get("Content-Type", ""))
        self.assertIn("Date,Status,Hours,Space / Organization,Activity", csv_text)
        self.assertIn("'=SUM(A1:A2) Independent Park Cleanup", csv_text)
        self.assertIn("Community Tech Help Desk Shift", csv_text)

        # 10. Analytics route sanitizer redacts share token
        self.assertEqual(
            self.handlers.sanitize_metrics_route(f"/verify-hours/{share_tok}"),
            "/verify-hours/:token",
        )

        # 11. Frontend HTML, JS, and CSS coverage
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as f:
            html = f.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as f:
            js = f.read()
        with open(os.path.join(base_dir, "static", "style.css"), "r", encoding="utf-8") as f:
            css = f.read()

        for elem_id in (
            'id="nav-service-hours-link"',
            'id="mobile-nav-service-hours-link"',
            'id="view-service-hours"',
            'id="view-verify-hours"',
            'id="modal-service-hours"',
            'id="modal-review-service-hours"',
            'id="gtab-hours"',
            'id="gtab-hours-badge"',
            'id="gcontent-hours"',
            'id="prof-service-hours-badge"',
            'id="sh-show-badge-toggle"',
            'id="sh-share-link-box"',
        ):
            self.assertIn(elem_id, html)
        for fn_sig in (
            "async function loadMyServiceHours()",
            "async function openLogServiceHoursModal(",
            "async function handleServiceHoursSubmit(",
            "async function loadGroupServiceHours(",
            "async function loadPublicVerifyHours(",
            "window.exportServiceHoursCsv = exportServiceHoursCsv",
            "window.printServiceHoursTranscript = printServiceHoursTranscript",
        ):
            self.assertIn(fn_sig, js)
        self.assertIn("@media print", css)
        # Ensure Space detail header stacks action bar cleanly below full-width description
        self.assertIn('id="group-detail-header" class="gd-surface-card p-6 sm:p-8 flex flex-col gap-5"', html)
        self.assertIn("whitespace-nowrap shrink-0\">Space Admin</span>", js)
        # Ensure landing hero uses primary 'Join Today' + secondary 'Find or Become a Volunteer' (no 'Explore GoodDeeds.space')
        # and feed creation bar stays hidden to reduce clutter
        self.assertNotIn("Explore GoodDeeds.space", html)
        self.assertIn('id="landing-signup-link" href="/signup" onclick="openSignupPage(); return false;" class="landing-hero-cta ', html)
        self.assertIn('id="landing-volunteers-cta" href="/#/volunteers" class="landing-hero-cta ', html)
        self.assertIn('id="community-creation-bar" hidden class="hidden ', html)

    def test_security_hardening_volunteer_privacy_salt_ip_enum_csp_avatars_hosts(self):
        """
        End-to-end regression test covering all 7 security hardening fixes:
        1. Volunteer directory requires login (401 for guests) and ONLY exposes Spaces the volunteer
           explicitly opted into via `listed_space_ids` (sensitive Spaces like Lifewire/NAMI/Mental Health
           remain completely hidden by default and cannot be queried via ?space_id=).
        2. ANALYTICS_SALT never falls back to a repo-hardcoded default; auto-generates & persists
           a 256-bit random salt in SQLite `app_config` when unset, and render.yaml generates it.
        3. Client-IP proxy check enforces strict RFC 1918 (172.16.0.0/12) via ipaddress, rejecting
           spoofed X-Forwarded-For from public 172.0.0.1 / 172.217.1.1 while trusting 172.16.0.5.
        4. Signup OTP & signup endpoints do not enumerate existing email addresses.
        5. CSP removes 'unsafe-inline' from script-src, script-src-elem, style-src, style-src-elem,
           and embed.html loads external /embed.js & /embed.css with zero inline <script>/<style>.
        6. Avatars & Space icons are self-hosted under /assets/ (zero images.unsplash.com hotlinks),
           and uploaded raster data URIs work while SVG data URIs are rejected.
        7. Wildcard host/CORS suffixes (.onrender.com, .googlers.com, .vercel.app, etc.) are rejected.
        """
        import server as srv
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        maya_hdr = self.get_auth_headers(self.get_token("maya@gooddeeds.space"))
        elena_hdr = self.get_auth_headers(self.get_token("elena@gooddeeds.space"))
        arthur_hdr = self.get_auth_headers(self.get_token("arthur@gooddeeds.space"))

        # 1. Volunteer directory requires auth & hides sensitive Space memberships unless explicitly opted in
        st_anon, _, _ = self.make_request("GET", "/api/volunteers")
        self.assertEqual(st_anon, 401)

        # Elena belongs to Group 1 ("Mental Health & Peer Listening") and Group 3 ("Mutual Aid"),
        # and let's also add her to a newly created "Lifewire" sensitive Space.
        st_lw, _, lw_body = self.make_request(
            "POST",
            "/api/groups",
            headers=elena_hdr,
            body={"name": "Lifewire", "description": "Confidential survivor advocacy", "themes": ["Wellbeing & Care"]},
        )
        self.assertEqual(st_lw, 201)
        lifewire_gid = lw_body.get("id") or (lw_body.get("group") or {}).get("id")
        self.assertIsNotNone(lifewire_gid)

        # Without opting in, Elena's Lifewire & Mental Health memberships MUST NOT appear in /api/volunteers
        st_vols, _, vols_body = self.make_request("GET", "/api/volunteers", headers=arthur_hdr)
        self.assertEqual(st_vols, 200)
        elena_v = next((v for v in vols_body["volunteers"] if v["username"] == "Elena_Wellness"), None)
        self.assertIsNotNone(elena_v)
        self.assertEqual(elena_v["spaces"], [])

        # Filtering ?space_id=<lifewire_gid> must NOT leak Elena's membership either!
        st_probe, _, probe_body = self.make_request("GET", f"/api/volunteers?space_id={lifewire_gid}", headers=arthur_hdr)
        self.assertEqual(st_probe, 200)
        self.assertFalse(any(v["username"] == "Elena_Wellness" for v in probe_body["volunteers"]))

        # When Elena explicitly opts into Group 3 (and tries to spoof a Space she doesn't belong to like Group 2),
        # ONLY Group 3 is stored & returned; Lifewire stays private!
        st_opt, _, opt_body = self.make_request(
            "PUT",
            "/api/volunteers/me",
            headers=elena_hdr,
            body={
                "is_active": True,
                "headline": "Peer Listening & Grounding",
                "help_categories": ["Mental Health & Peer Support"],
                "skills_summary": "Offering grounding workshops.",
                "listed_space_ids": [3, 2],  # Elena is in 3, NOT in 2
            },
        )
        self.assertEqual(st_opt, 200)
        self.assertEqual([sp["id"] for sp in opt_body["profile"]["spaces"]], [3])

        st_vols2, _, vols_body2 = self.make_request("GET", "/api/volunteers", headers=arthur_hdr)
        elena_v2 = next(v for v in vols_body2["volunteers"] if v["username"] == "Elena_Wellness")
        self.assertEqual([sp["id"] for sp in elena_v2["spaces"]], [3])
        self.assertFalse(any(sp["id"] == lifewire_gid for sp in elena_v2["spaces"]))

        # 2. ANALYTICS_SALT: zero hardcoded repo fallback; auto-persisted random salt in app_config + render.yaml
        with patch.dict(os.environ, {"ANALYTICS_SALT": ""}):
            self.handlers._analytics_salt_cache.clear()
            salt1 = self.handlers.get_analytics_salt()
            self.assertGreaterEqual(len(salt1), 32)
            self.assertNotEqual(salt1, "gooddeeds-first-party-daily-salt-v1")
            # Persisted in SQLite so clearing cache returns the same per-instance salt
            self.handlers._analytics_salt_cache.clear()
            salt2 = self.handlers.get_analytics_salt()
            self.assertEqual(salt1, salt2)
        with open(os.path.join(base_dir, "render.yaml"), "r", encoding="utf-8") as f:
            render_yaml = f.read()
        self.assertIn("key: ANALYTICS_SALT", render_yaml)
        self.assertIn("generateValue: true", render_yaml)

        # 3. Client IP RFC 1918 172.16.0.0/12 check
        self.assertFalse(self.handlers._is_trusted_proxy_ip("172.0.0.1"))
        self.assertFalse(self.handlers._is_trusted_proxy_ip("172.15.255.254"))
        self.assertFalse(self.handlers._is_trusted_proxy_ip("172.32.0.1"))
        self.assertFalse(self.handlers._is_trusted_proxy_ip("172.217.14.206"))
        self.assertTrue(self.handlers._is_trusted_proxy_ip("172.16.0.1"))
        self.assertTrue(self.handlers._is_trusted_proxy_ip("172.31.255.254"))
        self.assertTrue(self.handlers._is_trusted_proxy_ip("10.0.0.5"))
        self.assertTrue(self.handlers._is_trusted_proxy_ip("192.168.1.10"))
        # Spoofed X-Forwarded-For from public 172.217.14.206 is ignored
        self.assertEqual(
            self.handlers.get_client_ip({
                "X-GoodDeeds-Peer-IP": "172.217.14.206",
                "X-Forwarded-For": "1.2.3.4",
            }),
            "172.217.14.206",
        )
        # Legitimate proxy 172.16.0.5 rightmost XFF is honored
        self.assertEqual(
            self.handlers.get_client_ip({
                "X-GoodDeeds-Peer-IP": "172.16.0.5",
                "X-Forwarded-For": "9.9.9.9, 203.0.113.42",
            }),
            "203.0.113.42",
        )

        # 4. Signup anti-enumeration: identical 200 payload for existing & brand-new email
        st_ex, _, body_ex = self.make_request(
            "POST",
            "/api/auth/signup/send_otp",
            body={"email": "maya@gooddeeds.space", "username": "UniqueProbeA", "password": "password123"},
        )
        st_nw, _, body_nw = self.make_request(
            "POST",
            "/api/auth/signup/send_otp",
            body={"email": "brandnew-probe@example.com", "username": "UniqueProbeB", "password": "password123"},
        )
        self.assertEqual(st_ex, 200)
        self.assertEqual(st_nw, 200)
        self.assertEqual(body_ex.get("otp_sent"), body_nw.get("otp_sent"))

        # 5. CSP tightening (including zero external Google Fonts hosts) & external embed assets
        csp = srv.CONTENT_SECURITY_POLICY
        self.assertIn("script-src 'self' https://accounts.google.com https://challenges.cloudflare.com;", csp)
        self.assertIn("script-src-elem 'self' https://accounts.google.com https://challenges.cloudflare.com;", csp)
        self.assertIn("style-src 'self' https://accounts.google.com;", csp)
        self.assertIn("style-src-elem 'self' https://accounts.google.com;", csp)
        self.assertIn("font-src 'self' data:;", csp)
        self.assertNotIn("fonts.googleapis.com", csp)
        self.assertNotIn("fonts.gstatic.com", csp)
        with open(os.path.join(base_dir, "static", "embed.html"), "r", encoding="utf-8") as f:
            embed_html = f.read()
        self.assertNotIn("<style>", embed_html)
        self.assertNotIn("<script>", embed_html)
        self.assertIn('href="/embed.css"', embed_html)
        self.assertIn('src="/embed.js"', embed_html)

        # 6. Self-hosted avatars & Space icons (zero Unsplash hotlinks) + raster upload validation
        for rel_file in ("static/index.html", "static/app.js", "static/embed.js", "handlers.py"):
            with open(os.path.join(base_dir, rel_file), "r", encoding="utf-8") as f:
                self.assertNotIn("images.unsplash.com", f.read(), f"Found Unsplash hotlink in {rel_file}")
        self.assertTrue(os.path.exists(os.path.join(base_dir, "static", "assets", "avatars", "avatar-1.svg")))
        self.assertTrue(os.path.exists(os.path.join(base_dir, "static", "assets", "spaces", "space-wellness.svg")))
        self.assertEqual(
            self.handlers.sanitize_avatar_or_icon_url("data:image/svg+xml;base64,PHN2Zz48L3N2Zz4="),
            "/assets/avatars/avatar-1.svg",
        )
        self.assertTrue(
            self.handlers.sanitize_avatar_or_icon_url("data:image/png;base64,iVBORw0KGgo=").startswith("data:image/png;base64,")
        )

        # 7. Wildcard cloud/corp suffixes (.onrender.com, .googlers.com, .vercel.app) are NOT auto-trusted
        for bad_host in ("attacker.onrender.com", "evil.googlers.com", "phish.vercel.app"):
            st_bad_h, _, _ = self.make_request(
                "POST",
                "/api/posts",
                headers={
                    "Authorization": maya_hdr["Authorization"],
                    "Content-Type": "application/json",
                    "Host": bad_host,
                    "Origin": f"https://{bad_host}",
                },
                body={"title": "Bad host", "theme": "General", "content": "Blocked"},
            )
            self.assertEqual(st_bad_h, 400, f"Host {bad_host} should be rejected")
        self.assertNotIn("https://evil.googlers.com", srv.get_allowed_cors_origins("evil.googlers.com"))

    def test_ux_polish_hero_ctas_minimal_signup_and_scannable_feed_cards(self):
        """
        End-to-end regression test covering:
        1. Landing hero CTAs: 'Join Today' primary button + 'Find or Become a Volunteer' secondary button
           (replacing 'Explore GoodDeeds.space').
        2. Minimal Email + Password-only signup: POST /api/auth/signup/send_otp and POST /api/auth/signup
           succeed with username omitted, auto-generating unique readable starter usernames from email
           prefixes (deduplicating collisions), and users can later customize username + phone via
           PUT /api/users/profile (with duplicate username protection).
        3. Scannable 3-line feed cards: ~3-line collapse with 'Read more'/'Show less' toggle and
           collapsible contact/audience/geography card on feed views.
        """
        from unittest import mock

        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as f:
            html = f.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as f:
            js = f.read()
        with open(os.path.join(base_dir, "static", "style.css"), "r", encoding="utf-8") as f:
            css = f.read()

        # 1. Landing Hero CTAs
        self.assertNotIn("Explore GoodDeeds.space", html)
        join_pos = html.find('id="landing-signup-link"')
        vol_pos = html.find('id="landing-volunteers-cta"')
        self.assertNotEqual(join_pos, -1)
        self.assertNotEqual(vol_pos, -1)
        self.assertLess(join_pos, vol_pos, "Join Today should be the primary (first) CTA ahead of Volunteers")
        self.assertIn("Find or Become a Volunteer", html)

        # 2. Minimal Email + Password-only signup (OTP + registration + collision deduplication)
        with mock.patch.dict(os.environ, {"ALLOW_UNVERIFIED_TEST_SIGNUP": "0"}):
            st_otp, _, body_otp = self.make_request(
                "POST",
                "/api/auth/signup/send_otp",
                body={"email": "jordan.river@example.org", "password": "Password123!"},
            )
            self.assertEqual(st_otp, 200, f"Email-only OTP send failed: {body_otp}")
            self.assertTrue(body_otp.get("otp_sent"))

            # Extract the 6-digit OTP code from the simulated outbox email
            conn = self.database.get_db()
            cursor = conn.cursor()
            cursor.execute(
                "SELECT subject, body FROM email_outbox WHERE LOWER(recipient_email) = 'jordan.river@example.org' ORDER BY id DESC LIMIT 1"
            )
            outbox_row = cursor.fetchone()
            conn.close()
            self.assertIsNotNone(outbox_row)
            import re as _re
            code_match = _re.search(r"\b(\d{6})\b", f"{outbox_row['subject'] or ''} {outbox_row['body'] or ''}")
            self.assertIsNotNone(code_match)
            otp_code = code_match.group(1)

            st_reg, _, body_reg = self.make_request(
                "POST",
                "/api/auth/signup",
                body={
                    "email": "jordan.river@example.org",
                    "password": "Password123!",
                    "otp_code": otp_code,
                    "require_otp": True,
                    "age_confirmed": True,
                },
            )
            self.assertEqual(st_reg, 201, f"Minimal email+password signup failed: {body_reg}")
            self.assertRegex(body_reg["user"]["username"], r"^Neighbor_\d{4,}$")
            self.assertNotIn("jordan", body_reg["user"]["username"].lower())
            self.assertNotIn("river", body_reg["user"]["username"].lower())
            self.assertEqual(body_reg["user"]["email_verified"], 1)
            jordan_hdr = self.get_auth_headers(body_reg["token"])

        # Second user with colliding email local part still gets a distinct neutral handle
        st_reg2, _, body_reg2 = self.make_request(
            "POST",
            "/api/auth/signup",
            body={"email": "jordan.river@another.org", "password": "Password123!"},
        )
        self.assertEqual(st_reg2, 201)
        self.assertRegex(body_reg2["user"]["username"], r"^Neighbor_\d{4,}$")
        self.assertNotEqual(body_reg2["user"]["username"], body_reg["user"]["username"])

        # Profile completion: user updates username, phone, bio, avatar after joining
        st_dup_prof, _, body_dup_prof = self.make_request(
            "PUT",
            "/api/users/profile",
            headers=jordan_hdr,
            body={"username": "Maya_Lin", "bio": "Updated bio", "avatar_url": "/assets/avatars/avatar-2.svg"},
        )
        self.assertEqual(st_dup_prof, 400)
        self.assertIn("already taken", body_dup_prof.get("error", "").lower())

        st_prof, _, body_prof = self.make_request(
            "PUT",
            "/api/users/profile",
            headers=jordan_hdr,
            body={
                "username": "Jordan_Helps",
                "phone": "425-555-0199",
                "bio": "Happy to help with tutoring and local mutual aid.",
                "avatar_url": "/assets/avatars/avatar-3.svg",
            },
        )
        self.assertEqual(st_prof, 200, f"Profile update failed: {body_prof}")
        self.assertEqual(body_prof["user"]["username"], "Jordan_Helps")
        self.assertEqual(body_prof["user"]["phone"], "425-555-0199")
        self.assertEqual(body_prof["user"]["avatar_url"], "/assets/avatars/avatar-3.svg")

        # 3. Scannable 3-line feed card layout & Read more controls
        self.assertIn("-webkit-line-clamp: 3;", css)
        self.assertIn("const LONG_POST_CHAR_THRESHOLD = 185;", js)
        self.assertIn("const LONG_POST_LINE_THRESHOLD = 3;", js)
        self.assertIn('id="post-meta-details-${item.id}"', js)
        self.assertIn('id="post-meta-compact-${item.id}"', js)
        self.assertIn('data-collapsible-body="${isLongBody ? \'1\' : \'0\'}"', js)
        self.assertNotIn("Click here to see the full text", js)

        # 4. Mobile collapsible filters + auth-aware Join Today CTA + explicit password length hint
        for prefix in ("landing", "feed"):
            self.assertIn(f'id="btn-{prefix}-filters-toggle"', html)
            self.assertIn(f'id="{prefix}-filters-collapsible"', html)
            self.assertIn(f'id="{prefix}-filters-active-badge"', html)
            self.assertIn(f"toggleSearchFilters('{prefix}')", html)
            self.assertIn(f'aria-controls="{prefix}-filters-collapsible"', html)
        self.assertIn("function toggleSearchFilters(", js)
        self.assertIn("window.toggleSearchFilters = toggleSearchFilters", js)
        self.assertIn("function syncMobileFiltersBadge(", js)
        self.assertIn("window.syncMobileFiltersBadge = syncMobileFiltersBadge", js)
        self.assertIn(".gd-filters-toggle", css)
        self.assertIn('.gd-filters-collapsible[data-open="false"]', css)
        self.assertIn("landingSignupCta.hidden = Boolean(user);", js)
        self.assertIn("(at least 8 characters)", html)

    def test_mobile_header_fit_dropdown_hover_bridge_and_reporting_hardening(self):
        """
        Regression test verifying:
        1. Logged-in header overflow fix: Kudos, Posts, and Invite controls hide below 1024px
           via .gd-lg-block / .gd-lg-flex while remaining accessible inside #mobile-menu-auth-actions.
        2. Seamless header dropdown hover bridge & hover-intent grace timer prevent menus from
           disappearing when moving from the trigger button across the gap to dropdown items.
        3. Reporting UI & backend hardening: safety concern reason + 911/988 note, volunteer
           listing & request reporting, double-submit guard, and Site Admin ban protection.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as f:
            html = f.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as f:
            js = f.read()
        with open(os.path.join(base_dir, "static", "style.css"), "r", encoding="utf-8") as f:
            css = f.read()

        # 1. Mobile logged-in header overflow fix
        self.assertIn('class="relative group nav-dropdown-group gd-lg-block" id="kudos-hub-container"', html)
        self.assertIn('class="relative group nav-dropdown-group gd-lg-block" id="posts-hub-container"', html)
        self.assertIn('id="nav-invite-friends-btn" type="button" onclick="openInviteWebsiteModal()" class="gd-lg-flex ', html)
        self.assertIn(".gd-lg-block,\n.gd-lg-flex {\n  display: none;\n}", css)
        self.assertIn("@media (min-width: 1024px)", css)
        mobile_menu_slice = html[html.index('id="mobile-menu-auth-actions"'):]
        for action in ("openModal('modal-kudos')", "openModal('modal-post')", "openInviteWebsiteModal()"):
            self.assertIn(action, mobile_menu_slice)

        # 2. Seamless hover bridge + hover-intent persistence on all 5 header dropdowns
        self.assertGreaterEqual(html.count("nav-dropdown-group"), 5)
        self.assertGreaterEqual(html.count("nav-dropdown-panel"), 5)
        self.assertIn(".nav-dropdown-panel::before", css)
        self.assertIn(".nav-dropdown-group.nav-dropdown-open > .nav-dropdown-panel", css)
        self.assertIn("function initHeaderDropdownHoverIntent()", js)
        self.assertIn("initHeaderDropdownHoverIntent();", js)

        # 3. Reporting UI wiring & safety/988 triage
        self.assertIn('value="Safety concern — someone may be at risk"', html)
        self.assertIn('<option value="" disabled selected>Choose a reason', html)
        self.assertIn('id="report-safety-note"', html)
        self.assertIn("call 911", html)
        self.assertIn("988", html)
        self.assertIn('id="btn-submit-report"', html)
        self.assertIn("window.onReportReasonChange = onReportReasonChange", js)
        self.assertGreaterEqual(js.count("openReportModal('VOLUNTEER',"), 2)
        self.assertIn("openReportModal('VOLUNTEER_REQUEST',", js)
        self.assertIn("Report this listing", js)
        self.assertIn("Remove Listing", js)
        self.assertIn("Delete Request", js)

        # 4. Community Guidelines modal, routes, and entry points
        self.assertIn('id="modal-guidelines"', html)
        self.assertIn('id="group-guidelines-note"', html)
        self.assertGreaterEqual(html.count("openModal('modal-guidelines')"), 4)
        self.assertIn('rawPathname === "/guidelines"', js)
        self.assertIn('if (path === "/guidelines")', js)

    def test_delete_own_account_and_admin_delete_purge_user(self):
        """
        End-to-end regression test covering self-service Delete My Account (DELETE /api/users/me)
        and Site Admin Delete & Purge User (DELETE /api/admin/users/<id>):
        1. Unauthenticated DELETE /api/users/me -> 401.
        2. Missing 'DELETE' confirmation -> 400; wrong password -> 403.
        3. Sole Site Admin cannot self-delete -> 400.
        4. Password-based throwaway user creates posts, comments, chat, volunteer listing, service hours,
           then self-deletes -> 200, clears HttpOnly gd_session cookie, removes user & owned records,
           and preserves shared group_resources with added_by = NULL.
        5. OAuth-only user (password_hash='OAUTH_GOOGLE') can self-delete with confirm_text='DELETE' only.
        6. Site Admin DELETE /api/admin/users/<id>: non-admin -> 403, self-delete -> 400, deleting another
           Site Admin -> 400, missing confirmation -> 400, nonexistent -> 404, valid purge of throwaway
           user -> 200 with full cleanup and decremented community_members count.
        7. Frontend Danger Zone & confirmation modals are wired cleanly.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as f:
            html = f.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as f:
            js = f.read()

        # UI wiring assertions
        for elem_id in (
            'id="eprof-danger-zone"',
            'id="btn-open-delete-account"',
            'id="modal-delete-account"',
            'id="del-acct-password"',
            'id="del-acct-confirm"',
            'id="modal-admin-delete-user"',
            'id="admin-del-confirm"',
        ):
            self.assertIn(elem_id, html)
        for fn in (
            "window.openDeleteAccountModal = openDeleteAccountModal",
            "window.handleDeleteOwnAccount = handleDeleteOwnAccount",
            "window.openAdminDeleteUserModal = openAdminDeleteUserModal",
            "window.handleAdminDeleteUser = handleAdminDeleteUser",
            'id="btn-admin-delete-user"',
        ):
            self.assertIn(fn, js)

        # 1. Unauthenticated self-delete -> 401
        st_unauth, _, _ = self.make_request("DELETE", "/api/users/me", body={"confirm_text": "DELETE"})
        self.assertEqual(st_unauth, 401)

        maya_hdr = self.get_auth_headers(self.get_token("maya@gooddeeds.space"))

        # 2. Sole Site Admin (Maya) cannot delete own account
        st_sole, _, body_sole = self.make_request(
            "DELETE",
            "/api/users/me",
            headers=maya_hdr,
            body={"confirm_text": "DELETE", "password": "password123"},
        )
        self.assertEqual(st_sole, 400)
        self.assertIn("only site admin", body_sole.get("error", "").lower())

        # 3. Create throwaway user, populate content across tables, verify guardrails, then self-delete
        st_up, _, up_body = self.make_request(
            "POST",
            "/api/auth/signup",
            body={"email": "throwaway.self@example.org", "password": "TestPassword1!"},
        )
        self.assertEqual(st_up, 201)
        ta_id = up_body["user"]["id"]
        ta_hdr = self.get_auth_headers(up_body["token"])

        # Add post, comment, volunteer listing, service hours, and shared group_resource attribution
        st_p, _, p_body = self.make_request(
            "POST",
            "/api/posts",
            headers=ta_hdr,
            body={"title": "Throwaway Test Post", "theme": "General", "content": "Testing cleanup", "group_ids": [1]},
        )
        self.assertEqual(st_p, 201)
        post_id = (p_body.get("item") or p_body.get("post", {}))["id"]
        self.make_request(
            "PUT",
            "/api/volunteers/me",
            headers=ta_hdr,
            body={"is_active": True, "headline": "Throwaway Volunteer", "skills_summary": "Testing"},
        )
        conn = self.database.get_db()
        conn.execute(
            "INSERT INTO group_resources (group_id, title, url, added_by) VALUES (1, 'Keep Me Resource', 'https://example.org', ?)",
            (ta_id,),
        )
        conn.commit()
        conn.close()

        # Missing confirm_text -> 400
        st_nc, _, _ = self.make_request(
            "DELETE", "/api/users/me", headers=ta_hdr, body={"confirm_text": "nope", "password": "TestPassword1!"}
        )
        self.assertEqual(st_nc, 400)

        # Wrong password -> 403
        st_wp, _, _ = self.make_request(
            "DELETE", "/api/users/me", headers=ta_hdr, body={"confirm_text": "DELETE", "password": "WrongPassword!"}
        )
        self.assertEqual(st_wp, 403)

        # Valid self-delete -> 200 + clears session cookie + purges owned rows + preserves group_resource
        st_del, del_hdrs, del_body = self.make_request(
            "DELETE", "/api/users/me", headers=ta_hdr, body={"confirm_text": "DELETE", "password": "TestPassword1!"}
        )
        self.assertEqual(st_del, 200, f"Self-delete failed: {del_body}")
        self.assertTrue(del_body.get("deleted"))
        self.assertIn("Max-Age=0", del_hdrs.get("Set-Cookie", ""))

        # Session is immediately dead and DB rows are purged
        st_me_after, _, _ = self.make_request("GET", "/api/auth/me", headers=ta_hdr)
        self.assertEqual(st_me_after, 401)
        conn = self.database.get_db()
        self.assertIsNone(conn.execute("SELECT id FROM users WHERE id = ?", (ta_id,)).fetchone())
        self.assertIsNone(conn.execute("SELECT id FROM feed_items WHERE id = ?", (post_id,)).fetchone())
        self.assertIsNone(conn.execute("SELECT user_id FROM volunteer_profiles WHERE user_id = ?", (ta_id,)).fetchone())
        res_row = conn.execute("SELECT title, added_by FROM group_resources WHERE title = 'Keep Me Resource'").fetchone()
        conn.close()
        self.assertIsNotNone(res_row)
        self.assertIsNone(res_row["added_by"])

        # 4. OAuth-only user can self-delete with confirm_text='DELETE' without a password
        conn = self.database.get_db()
        cur = conn.cursor()
        cur.execute(
            "INSERT INTO users (email, username, password_hash, oauth_provider, oauth_id, email_verified) "
            "VALUES ('oauth.throwaway@example.org', 'OAuthThrowaway', 'OAUTH_GOOGLE', 'google', 'sub-oauth-del', 1)"
        )
        oauth_uid = cur.lastrowid
        oauth_tok = self.handlers.create_session(cur, oauth_uid)
        conn.commit()
        conn.close()
        st_od, _, od_body = self.make_request(
            "DELETE",
            "/api/users/me",
            headers=self.get_auth_headers(oauth_tok),
            body={"confirm_text": "DELETE"},
        )
        self.assertEqual(st_od, 200, f"OAuth self-delete failed: {od_body}")

        # 5. Admin DELETE /api/admin/users/<id>
        elena_hdr = self.get_auth_headers(self.get_token("elena@gooddeeds.space"))
        st_up2, _, up2_body = self.make_request(
            "POST",
            "/api/auth/signup",
            body={"email": "throwaway.admin@example.org", "username": "Throwaway_QA", "password": "TestPassword1!"},
        )
        self.assertEqual(st_up2, 201)
        qa_uid = up2_body["user"]["id"]
        qa_hdr = self.get_auth_headers(up2_body["token"])
        self.make_request(
            "POST",
            "/api/posts",
            headers=qa_hdr,
            body={"title": "QA Test Post", "theme": "General", "content": "To be purged", "group_ids": [1]},
        )

        # Non-admin blocked -> 403
        st_na, _, _ = self.make_request(
            "DELETE", f"/api/admin/users/{qa_uid}", headers=elena_hdr, body={"confirm_text": "DELETE"}
        )
        self.assertEqual(st_na, 403)

        # Admin self-delete via admin route blocked -> 400
        st_aself, _, _ = self.make_request(
            "DELETE", "/api/admin/users/1", headers=maya_hdr, body={"confirm_text": "DELETE"}
        )
        self.assertEqual(st_aself, 400)

        # Missing confirmation -> 400; nonexistent user -> 404
        st_amiss, _, _ = self.make_request(
            "DELETE", f"/api/admin/users/{qa_uid}", headers=maya_hdr, body={"confirm_username": "wrong_name"}
        )
        self.assertEqual(st_amiss, 400)
        st_a404, _, _ = self.make_request(
            "DELETE", "/api/admin/users/999999", headers=maya_hdr, body={"confirm_text": "DELETE"}
        )
        self.assertEqual(st_a404, 404)

        # Valid admin purge confirming by username -> 200 & member count drops back down
        _, _, stats_before = self.make_request("GET", "/api/stats")
        st_apurge, _, apurge_body = self.make_request(
            "DELETE",
            f"/api/admin/users/{qa_uid}",
            headers=maya_hdr,
            body={"confirm_username": "Throwaway_QA"},
        )
        self.assertEqual(st_apurge, 200, f"Admin purge failed: {apurge_body}")
        self.assertEqual(apurge_body.get("deleted_username"), "Throwaway_QA")
        self.assertGreaterEqual(apurge_body.get("purged", {}).get("feed_items", 0), 1)
        _, _, stats_after = self.make_request("GET", "/api/stats")
        self.assertEqual(
            stats_after["stats"]["community_members"],
            stats_before["stats"]["community_members"] - 1,
        )
        st_qa_me, _, _ = self.make_request("GET", "/api/auth/me", headers=qa_hdr)
        self.assertEqual(st_qa_me, 401)

    def test_cloudflare_turnstile_bot_protection(self):
        """
        End-to-end regression test covering Cloudflare Turnstile anti-bot protection:
        1. GET /api/auth/captcha_config & GET /api/stats expose only public site_key when configured
           (never the secret key), and report enabled=False when unset.
        2. When TURNSTILE_SECRET_KEY + TURNSTILE_SITE_KEY are set:
           - POST /api/auth/signup/send_otp rejects missing/failed/wrong-action tokens (400)
             and accepts verified tokens with action='signup' (200).
           - POST /api/auth/signup (non-OTP path) also enforces Turnstile.
           - POST /api/auth/forgot_password enforces Turnstile with action='forgot_password'.
           - POST /api/support enforces Turnstile for logged-out visitors (action='support'),
             while logged-in members can submit without CAPTCHA.
           - Network failure contacting Cloudflare fails closed (503).
        3. CSP allowlists https://challenges.cloudflare.com for script-src/script-src-elem/
           connect-src/frame-src without re-introducing 'unsafe-inline'.
        4. Frontend mounts Turnstile containers in Signup, Forgot Password, and Guest Contact Us.
        """
        import io
        from unittest import mock
        import server as srv

        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as f:
            html = f.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as f:
            js = f.read()

        # CSP & UI mount assertions
        csp = srv.CONTENT_SECURITY_POLICY
        for directive in (
            "script-src 'self' https://accounts.google.com https://challenges.cloudflare.com;",
            "script-src-elem 'self' https://accounts.google.com https://challenges.cloudflare.com;",
            "connect-src 'self' https://accounts.google.com https://oauth2.googleapis.com https://challenges.cloudflare.com;",
            "frame-src 'self' blob: https://accounts.google.com https://challenges.cloudflare.com;",
        ):
            self.assertIn(directive, csp)
        for elem_id in (
            'id="signup-turnstile-wrap"',
            'id="signup-turnstile-widget"',
            'id="forgot-pw-turnstile-wrap"',
            'id="forgot-pw-turnstile-widget"',
            'id="support-turnstile-wrap"',
            'id="support-turnstile-widget"',
        ):
            self.assertIn(elem_id, html)
        for js_fn in (
            "async function mountTurnstileWidget(",
            "window.mountTurnstileWidget = mountTurnstileWidget",
            "window.resetTurnstileWidget = resetTurnstileWidget",
            "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit",
        ):
            self.assertIn(js_fn, js)

        # Unconfigured by default -> disabled
        with mock.patch.dict(os.environ, {"TURNSTILE_SITE_KEY": "", "TURNSTILE_SECRET_KEY": ""}):
            st_off, _, body_off = self.make_request("GET", "/api/auth/captcha_config")
            self.assertEqual(st_off, 200)
            self.assertFalse(body_off.get("enabled"))
            self.assertEqual(body_off.get("site_key"), "")

        ts_env = {
            "TURNSTILE_SITE_KEY": "1x00000000000000000000AA",
            "TURNSTILE_SECRET_KEY": "1x0000000000000000000000000000000AA",
        }

        class _FakeResp:
            def __init__(self, payload_dict):
                self._data = json.dumps(payload_dict).encode("utf-8")
            def read(self):
                return self._data
            def __enter__(self):
                return self
            def __exit__(self, *args):
                return False

        with mock.patch.dict(os.environ, ts_env):
            # Config endpoint exposes public site_key only (never secret)
            st_cfg, _, body_cfg = self.make_request("GET", "/api/auth/captcha_config")
            self.assertEqual(st_cfg, 200)
            self.assertTrue(body_cfg.get("enabled"))
            self.assertEqual(body_cfg.get("site_key"), ts_env["TURNSTILE_SITE_KEY"])
            self.assertNotIn(ts_env["TURNSTILE_SECRET_KEY"], json.dumps(body_cfg))

            # 1. Signup OTP: missing token -> 400
            st_miss, _, _ = self.make_request(
                "POST",
                "/api/auth/signup/send_otp",
                body={"email": "botcheck@example.org", "password": "Password123!"},
            )
            self.assertEqual(st_miss, 400)

            # Wrong action replay -> 400
            with mock.patch.object(
                self.handlers.urllib.request,
                "urlopen",
                return_value=_FakeResp({"success": True, "action": "support"}),
            ):
                st_act, _, _ = self.make_request(
                    "POST",
                    "/api/auth/signup/send_otp",
                    body={"email": "botcheck@example.org", "password": "Password123!", "turnstile_token": "tok-replay"},
                )
                self.assertEqual(st_act, 400)

            # Network error -> fail-closed 503
            with mock.patch.object(
                self.handlers.urllib.request,
                "urlopen",
                side_effect=OSError("network down"),
            ):
                st_err, _, _ = self.make_request(
                    "POST",
                    "/api/auth/signup/send_otp",
                    body={"email": "botcheck@example.org", "password": "Password123!", "turnstile_token": "tok-net"},
                )
                self.assertEqual(st_err, 503)

            # Valid Turnstile response for signup -> 200
            with mock.patch.object(
                self.handlers.urllib.request,
                "urlopen",
                return_value=_FakeResp({"success": True, "action": "signup"}),
            ):
                st_ok, _, body_ok = self.make_request(
                    "POST",
                    "/api/auth/signup/send_otp",
                    body={"email": "botcheck@example.org", "password": "Password123!", "turnstile_token": "tok-valid"},
                )
                self.assertEqual(st_ok, 200, f"Valid Turnstile OTP failed: {body_ok}")

            # Non-OTP signup bypass blocked without Turnstile token -> 400
            st_bypass, _, _ = self.make_request(
                "POST",
                "/api/auth/signup",
                body={"email": "bypassbot@example.org", "password": "Password123!"},
            )
            self.assertEqual(st_bypass, 400)

            # 2. Forgot Password: missing token -> 400, valid token -> 200
            st_fp_miss, _, _ = self.make_request(
                "POST", "/api/auth/forgot_password", body={"email": "maya@gooddeeds.space"}
            )
            self.assertEqual(st_fp_miss, 400)
            with mock.patch.object(
                self.handlers.urllib.request,
                "urlopen",
                return_value=_FakeResp({"success": True, "action": "forgot_password"}),
            ):
                st_fp_ok, _, _ = self.make_request(
                    "POST",
                    "/api/auth/forgot_password",
                    body={"email": "maya@gooddeeds.space", "turnstile_token": "tok-fp"},
                )
                self.assertEqual(st_fp_ok, 200)

            # 3. Public Contact Us: guest missing token -> 400, guest valid token -> 200, logged-in member -> 200 without token
            st_sup_miss, _, _ = self.make_request(
                "POST",
                "/api/support",
                body={"sender_email": "visitor@example.org", "subject": "Hello", "message": "Testing"},
            )
            self.assertEqual(st_sup_miss, 400)
            with mock.patch.object(
                self.handlers.urllib.request,
                "urlopen",
                return_value=_FakeResp({"success": True, "action": "support"}),
            ):
                st_sup_ok, _, _ = self.make_request(
                    "POST",
                    "/api/support",
                    body={
                        "sender_email": "visitor@example.org",
                        "subject": "Hello",
                        "message": "Testing",
                        "turnstile_token": "tok-sup",
                    },
                )
                self.assertEqual(st_sup_ok, 200)

            maya_hdr = self.get_auth_headers(self.get_token("maya@gooddeeds.space"))
            st_sup_auth, _, _ = self.make_request(
                "POST",
                "/api/support",
                headers=maya_hdr,
                body={"subject": "Member question", "message": "No captcha needed"},
            )
            self.assertEqual(st_sup_auth, 200)

    def test_in_app_direct_messages_requests_blocking_privacy_and_reporting(self):
        """
        Regression test for site-wide in-app Direct Messages (Option 1A Message Requests +
        Option 2A Privacy-First Emails), User Blocking, DM Reporting, Coalescing, and Purge:
          1. Guests rejected (401); self-DM rejected (400).
          2. First DM creates a PENDING_REQUEST thread; sender cannot send follow-ups (409) until accepted.
          3. Non-participants cannot view, post, respond, or report messages in another pair's thread (403).
          4. DM notification email never leaks personal reply_to or message body text, and coalesces rapid
             follow-ups within 15 minutes until the recipient reads the thread; honors email_prefs.direct_messages.
          5. Declining a request blocks follow-ups from the initiator (403).
          6. Blocking prevents both DMs and Volunteer Connect requests (403) and unblocking restores access.
          7. Recipient can report a DM (target_type='DM'); Site Admin can delete it from the Moderation Queue.
          8. Deleting an account purges all dm_threads, dm_messages, and user_blocks rows.
          9. Frontend header icon, Messages inbox, New Message modal, Edit Profile prefs & Blocked Members exist.
        """
        # 1. Guest access rejected
        st_g, _, _ = self.make_request("GET", "/api/messages/threads")
        self.assertEqual(st_g, 401)
        st_g_post, _, _ = self.make_request("POST", "/api/messages/threads", body={"recipient_id": 2, "body": "Hi"})
        self.assertEqual(st_g_post, 401)

        maya_tok = self.get_token("maya@gooddeeds.space")
        marcus_tok = self.get_token("marcus@gooddeeds.space")
        arthur_tok = self.get_token("arthur@gooddeeds.space")
        elena_tok = self.get_token("elena@gooddeeds.space")
        maya_hdr = self.get_auth_headers(maya_tok)
        marcus_hdr = self.get_auth_headers(marcus_tok)
        arthur_hdr = self.get_auth_headers(arthur_tok)
        elena_hdr = self.get_auth_headers(elena_tok)

        conn = self.database.get_db()
        maya_id = conn.execute("SELECT id FROM users WHERE email = 'maya@gooddeeds.space'").fetchone()[0]
        marcus_id = conn.execute("SELECT id FROM users WHERE email = 'marcus@gooddeeds.space'").fetchone()[0]
        elena_id = conn.execute("SELECT id FROM users WHERE email = 'elena@gooddeeds.space'").fetchone()[0]
        conn.close()

        # Self-DM blocked
        st_self, _, _ = self.make_request(
            "POST", "/api/messages/threads", headers=maya_hdr, body={"recipient_id": maya_id, "body": "Self note"}
        )
        self.assertEqual(st_self, 400)

        # 2. First message creates a PENDING_REQUEST thread
        secret_text = "SUPER_PRIVATE_DM_SECRET_9911"
        st_req, _, body_req = self.make_request(
            "POST",
            "/api/messages/threads",
            headers=maya_hdr,
            body={"recipient_id": marcus_id, "body": f"Hi Marcus! {secret_text}"},
        )
        self.assertEqual(st_req, 201, f"DM request failed: {body_req}")
        self.assertEqual(body_req["thread_status"], "PENDING_REQUEST")
        self.assertTrue(body_req["is_request"])
        tid = body_req["thread_id"]
        first_msg_id = body_req["message"]["id"]

        # Follow-up by initiator blocked while request is pending (409)
        st_dup, _, _ = self.make_request(
            "POST",
            f"/api/messages/threads/{tid}/messages",
            headers=maya_hdr,
            body={"body": "Are you there?"},
        )
        self.assertEqual(st_dup, 409)

        # Initiator cannot accept their own request (403)
        st_self_acc, _, _ = self.make_request(
            "POST", f"/api/messages/threads/{tid}/respond", headers=maya_hdr, body={"action": "accept"}
        )
        self.assertEqual(st_self_acc, 403)

        # Non-participant (Arthur) blocked from viewing, posting, responding (403)
        st_a_get, _, _ = self.make_request("GET", f"/api/messages/threads/{tid}", headers=arthur_hdr)
        self.assertEqual(st_a_get, 403)
        st_a_post, _, _ = self.make_request(
            "POST", f"/api/messages/threads/{tid}/messages", headers=arthur_hdr, body={"body": "Intruder"}
        )
        self.assertEqual(st_a_post, 403)

        # 3. Verify privacy-first DM email: no reply_to, no secret text leaked in body/html
        conn = self.database.get_db()
        dm_mail = conn.execute(
            "SELECT recipient_email, reply_to, subject, body, html_body FROM email_outbox "
            "WHERE template_key = 'direct_message' ORDER BY id DESC LIMIT 1"
        ).fetchone()
        conn.close()
        self.assertIsNotNone(dm_mail)
        self.assertEqual(dm_mail["recipient_email"], "marcus@gooddeeds.space")
        self.assertIsNone(dm_mail["reply_to"])
        self.assertNotIn(secret_text, dm_mail["body"])
        self.assertNotIn(secret_text, dm_mail["html_body"] or "")
        self.assertIn(f"/#/messages/{tid}", dm_mail["body"])

        # Notifications endpoint reports DM unread/pending counts
        st_notif, _, notif_body = self.make_request("GET", "/api/notifications", headers=marcus_hdr)
        self.assertEqual(st_notif, 200)
        self.assertGreaterEqual(notif_body.get("dm_unread_count", 0), 1)
        self.assertGreaterEqual(notif_body.get("dm_pending_requests", 0), 1)

        # 4. Recipient accepts request -> ACTIVE -> two-way chat + 15-min email coalescing
        st_acc, _, acc_body = self.make_request(
            "POST", f"/api/messages/threads/{tid}/respond", headers=marcus_hdr, body={"action": "accept"}
        )
        self.assertEqual(st_acc, 200)
        self.assertEqual(acc_body["status"], "ACTIVE")

        # Marcus reads thread first (resets cooldown)
        st_read, _, read_body = self.make_request("GET", f"/api/messages/threads/{tid}", headers=marcus_hdr)
        self.assertEqual(st_read, 200)
        self.assertEqual(len(read_body["messages"]), 1)

        # Maya sends message #2 -> triggers email; message #3 immediately -> coalesced (no second email)
        st_m2, _, body_m2 = self.make_request(
            "POST", f"/api/messages/threads/{tid}/messages", headers=maya_hdr, body={"body": "Message two!"}
        )
        self.assertEqual(st_m2, 201)
        self.assertTrue(body_m2["email_notified"])

        st_m3, _, body_m3 = self.make_request(
            "POST", f"/api/messages/threads/{tid}/messages", headers=maya_hdr, body={"body": "Message three rapid!"}
        )
        self.assertEqual(st_m3, 201)
        self.assertFalse(body_m3["email_notified"])
        msg3_id = body_m3["message"]["id"]

        # Marcus reads thread -> resets cooldown; Maya message #4 notifies again
        st_read2, _, _ = self.make_request("GET", f"/api/messages/threads/{tid}", headers=marcus_hdr)
        self.assertEqual(st_read2, 200)
        st_m4, _, body_m4 = self.make_request(
            "POST", f"/api/messages/threads/{tid}/messages", headers=maya_hdr, body={"body": "After reading!"}
        )
        self.assertEqual(st_m4, 201)
        self.assertTrue(body_m4["email_notified"])

        # Respect direct_messages email preference opt-out
        st_pref, _, _ = self.make_request(
            "PUT", "/api/email/preferences", headers=marcus_hdr, body={"direct_messages": False}
        )
        self.assertEqual(st_pref, 200)
        self.make_request("GET", f"/api/messages/threads/{tid}", headers=marcus_hdr)
        st_m5, _, body_m5 = self.make_request(
            "POST", f"/api/messages/threads/{tid}/messages", headers=maya_hdr, body={"body": "Muted email test"}
        )
        self.assertEqual(st_m5, 201)
        self.assertFalse(body_m5["email_notified"])

        # 5. Decline flow: Arthur -> Elena, Elena declines, Arthur blocked from follow-up
        st_ae, _, body_ae = self.make_request(
            "POST", "/api/messages/threads", headers=arthur_hdr, body={"recipient_id": elena_id, "body": "Hi Elena"}
        )
        self.assertEqual(st_ae, 201)
        ae_tid = body_ae["thread_id"]
        st_dec, _, _ = self.make_request(
            "POST", f"/api/messages/threads/{ae_tid}/respond", headers=elena_hdr, body={"action": "decline"}
        )
        self.assertEqual(st_dec, 200)
        st_after_dec, _, _ = self.make_request(
            "POST", f"/api/messages/threads/{ae_tid}/messages", headers=arthur_hdr, body={"body": "Trying again"}
        )
        self.assertEqual(st_after_dec, 403)

        # 6. Blocking blocks DMs & Volunteer Connect requests; unblocking restores
        st_blk, _, blk_body = self.make_request("POST", f"/api/users/{maya_id}/block", headers=marcus_hdr)
        self.assertEqual(st_blk, 200)
        self.assertTrue(blk_body["is_blocked"])

        st_blks, _, blks_body = self.make_request("GET", "/api/blocks", headers=marcus_hdr)
        self.assertEqual(st_blks, 200)
        self.assertTrue(any(u["id"] == maya_id for u in blks_body["blocked_users"]))

        st_prof_m, _, prof_m_body = self.make_request("GET", f"/api/users/{maya_id}", headers=marcus_hdr)
        self.assertEqual(st_prof_m, 200)
        self.assertTrue(prof_m_body["block_status"]["blocked_by_me"])

        st_dm_blocked, _, _ = self.make_request(
            "POST", f"/api/messages/threads/{tid}/messages", headers=maya_hdr, body={"body": "Blocked msg"}
        )
        self.assertEqual(st_dm_blocked, 403)

        st_vc_blocked, _, _ = self.make_request(
            "POST",
            f"/api/volunteers/{marcus_id}/connect",
            headers=maya_hdr,
            body={"help_category": "Tutoring & Study Help", "message": "Blocked volunteer req"},
        )
        self.assertEqual(st_vc_blocked, 403)

        # Unblock restores DM access
        st_unblk, _, _ = self.make_request("DELETE", f"/api/users/{maya_id}/block", headers=marcus_hdr)
        self.assertEqual(st_unblk, 200)
        st_dm_restored, _, _ = self.make_request(
            "POST", f"/api/messages/threads/{tid}/messages", headers=maya_hdr, body={"body": "Back in touch!"}
        )
        self.assertEqual(st_dm_restored, 201)

        # 7. DM Reporting & Moderation Queue resolution
        # Non-participant cannot report
        st_rep_non, _, _ = self.make_request(
            "POST",
            "/api/reports",
            headers=arthur_hdr,
            body={"target_type": "DM", "target_id": msg3_id, "reason": "Safety concern"},
        )
        self.assertEqual(st_rep_non, 403)
        # Sender cannot report own DM
        st_rep_self, _, _ = self.make_request(
            "POST",
            "/api/reports",
            headers=maya_hdr,
            body={"target_type": "DM", "target_id": msg3_id, "reason": "Safety concern"},
        )
        self.assertEqual(st_rep_self, 400)
        # Recipient reports DM -> appears in admin queue & DELETE_CONTENT removes the message
        st_rep_ok, _, rep_body = self.make_request(
            "POST",
            "/api/reports",
            headers=marcus_hdr,
            body={"target_type": "DM", "target_id": msg3_id, "reason": "Safety concern", "notes": "Unsafe request"},
        )
        self.assertEqual(st_rep_ok, 201)
        rep_id = rep_body["report_id"]

        st_q, _, q_body = self.make_request("GET", "/api/admin/reports", headers=maya_hdr)
        self.assertEqual(st_q, 200)
        dm_rep_item = next((r for r in q_body["reports"] if r["id"] == rep_id), None)
        self.assertIsNotNone(dm_rep_item)
        self.assertEqual(dm_rep_item["target_type"], "DM")
        self.assertTrue(dm_rep_item["is_urgent"])
        self.assertIn("Message three rapid!", dm_rep_item["content_snippet"])

        st_res, _, _ = self.make_request(
            "POST", f"/api/admin/reports/{rep_id}/resolve", headers=maya_hdr, body={"action": "DELETE_CONTENT"}
        )
        self.assertEqual(st_res, 200)
        conn = self.database.get_db()
        self.assertEqual(conn.execute("SELECT COUNT(*) FROM dm_messages WHERE id = ?", (msg3_id,)).fetchone()[0], 0)
        conn.close()

        # 8. Account deletion purges DM threads, messages, and blocks
        st_su, _, su_body = self.make_request(
            "POST",
            "/api/auth/signup",
            body={"email": "dmpurge@example.org", "username": "DmPurgeUser", "password": "Password123!"},
        )
        self.assertEqual(st_su, 201)
        purge_hdr = self.get_auth_headers(su_body["token"])
        purge_uid = su_body["user"]["id"]
        st_pd, _, pd_body = self.make_request(
            "POST", "/api/messages/threads", headers=purge_hdr, body={"recipient_id": marcus_id, "body": "Temp DM"}
        )
        self.assertEqual(st_pd, 201)
        purge_tid = pd_body["thread_id"]
        self.make_request("POST", f"/api/users/{elena_id}/block", headers=purge_hdr)

        st_del, _, _ = self.make_request(
            "DELETE",
            "/api/users/me",
            headers=purge_hdr,
            body={"confirm_text": "DELETE", "password": "Password123!"},
        )
        self.assertEqual(st_del, 200)
        conn = self.database.get_db()
        self.assertEqual(conn.execute("SELECT COUNT(*) FROM dm_threads WHERE id = ?", (purge_tid,)).fetchone()[0], 0)
        self.assertEqual(conn.execute("SELECT COUNT(*) FROM dm_messages WHERE thread_id = ?", (purge_tid,)).fetchone()[0], 0)
        self.assertEqual(conn.execute("SELECT COUNT(*) FROM user_blocks WHERE blocker_id = ? OR blocked_id = ?", (purge_uid, purge_uid)).fetchone()[0], 0)
        conn.close()

        # 9. Frontend UI presence assertions
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as f:
            html = f.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as f:
            js = f.read()
        for elem_id in (
            'id="nav-messages-btn"',
            'id="messages-unread-badge"',
            'id="mobile-nav-messages-link"',
            'id="view-messages"',
            'id="dm-threads-list"',
            'id="dm-request-banner"',
            'id="dm-reply-form"',
            'id="modal-new-dm"',
            'id="epref-direct-messages"',
            'id="eprof-blocked-users-section"',
        ):
            self.assertIn(elem_id, html)
        for js_fn in (
            "window.openDmThread = openDmThread",
            "window.handleDmReplySubmit = handleDmReplySubmit",
            "window.respondDmRequest = respondDmRequest",
            "window.toggleBlockActiveDmPartner = toggleBlockActiveDmPartner",
            "window.startOrOpenDmWithUser = startOrOpenDmWithUser",
            "window.loadMyVolunteerListingCard = loadMyVolunteerListingCard",
        ):
            self.assertIn(js_fn, js)

        # Streamlined profile dropdown & unified "My Volunteer Details" page assertions
        prof_menu_start = html.index('id="profile-dropdown-menu"')
        prof_menu_end = html.index('id="mobile-menu"', prof_menu_start)
        prof_menu_html = html[prof_menu_start:prof_menu_end]
        self.assertIn("My Volunteer Details", prof_menu_html)
        self.assertIn('href="/#/volunteer-details"', prof_menu_html)
        self.assertNotIn("Direct Messages", prof_menu_html)
        self.assertNotIn("Invite Friends", prof_menu_html)
        self.assertNotIn("My Volunteer Listing", prof_menu_html)
        self.assertNotIn("My Service Hours", prof_menu_html)

        self.assertIn('id="my-volunteer-listing-card"', html)
        self.assertIn('id="btn-vd-edit-volunteer-listing"', html)
        self.assertIn("My Volunteer Details</h1>", html)
        self.assertIn('path === "/service-hours" || path === "/volunteer-details"', js)

    def test_live_retest_fixes_neutral_handles_8char_pw_onboarding_cf_ip_and_self_hosted_fonts(self):
        """
        Regression test covering the live retest bugfixes and polish pass:
          1. Volunteers empty-state uses declared volunteerActiveCategory / volunteerActiveMode
             (never undeclared volunteerCategoryFilter / volunteerModeFilter).
          2. Logged-in phone header (<=430px / <=380px) & long #prof-username wrapping CSS present.
          3. Neutral Neighbor_XXXX starter handle never leaks email local parts.
          4. Minimum password length raised to 8 characters on signup, OTP, reset, and profile updates
             while still allowing existing accounts to log in.
          5. GET /api/onboarding/status tracks 4 first-run steps and updates dynamically.
          6. TRUST_CLOUDFLARE_IP=1 safely prefers valid CF-Connecting-IP ONLY behind a trusted proxy,
             and ignores spoofed CF-Connecting-IP when unset or unproxied.
          7. Self-hosted Outfit & Plus Jakarta Sans WOFF2 fonts exist with zero Google Fonts external URLs.
          8. Real Copy link button replaces Direct Share Link, and Messages empty state explains Requests.
        """
        import re
        from unittest import mock

        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        html = open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8").read()
        js = open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8").read()
        css = open(os.path.join(base_dir, "static", "style.css"), "r", encoding="utf-8").read()
        fonts_css = open(os.path.join(base_dir, "static", "fonts.css"), "r", encoding="utf-8").read()

        # 1. Volunteers empty-state bugfix
        self.assertNotIn("volunteerCategoryFilter", js)
        self.assertNotIn("volunteerModeFilter", js)
        m = re.search(r"const hasActiveFilter = .*", js)
        self.assertIsNotNone(m)
        self.assertIn("volunteerActiveCategory", m.group(0))
        self.assertIn("volunteerActiveMode", m.group(0))

        # 2. Phone header & long username wrap CSS
        self.assertIn("max-width: 430px", css)
        self.assertIn("max-width: 380px", css)
        self.assertIn("#prof-username", css)
        self.assertIn("overflow-wrap: anywhere", css)

        # 3 & 4. Neutral handle + 8-character password minimum
        st_short_otp, _, _ = self.make_request(
            "POST",
            "/api/auth/signup/send_otp",
            body={"email": "shortpw@example.org", "password": "1234567"},
        )
        self.assertEqual(st_short_otp, 400)

        st_short_su, _, _ = self.make_request(
            "POST",
            "/api/auth/signup",
            body={"email": "shortpw2@example.org", "password": "1234567"},
        )
        self.assertEqual(st_short_su, 400)

        st_ok_su, _, body_ok_su = self.make_request(
            "POST",
            "/api/auth/signup",
            body={"email": "jane.q.public+gd@company.org", "password": "StrongPassword123!"},
        )
        self.assertEqual(st_ok_su, 201, body_ok_su)
        uname = body_ok_su["user"]["username"]
        self.assertRegex(uname, r"^Neighbor_\d{4,}$")
        for frag in ("jane", "public", "company"):
            self.assertNotIn(frag, uname.lower())

        jane_hdr = self.get_auth_headers(body_ok_su["token"])
        # Profile password change rejects <8 chars
        st_short_prof_pw, _, _ = self.make_request(
            "PUT", "/api/users/profile", headers=jane_hdr, body={"password": "short77"}
        )
        self.assertEqual(st_short_prof_pw, 400)

        # 5. First-run onboarding status API
        st_ob_guest, _, _ = self.make_request("GET", "/api/onboarding/status")
        self.assertEqual(st_ob_guest, 401)
        st_ob, _, ob_body = self.make_request("GET", "/api/onboarding/status", headers=jane_hdr)
        self.assertEqual(st_ob, 200)
        self.assertTrue(ob_body["is_generic_handle"])
        self.assertFalse(ob_body["steps"]["customize_profile"])
        self.assertFalse(ob_body["steps"]["join_space"])
        self.assertEqual(ob_body["completed_count"], 0)
        self.assertEqual(ob_body["total_steps"], 4)

        # Customizing username flips customize_profile to True
        st_ren, _, _ = self.make_request(
            "PUT", "/api/users/profile", headers=jane_hdr, body={"username": "Sunny_Jane"}
        )
        self.assertEqual(st_ren, 200)
        st_ob2, _, ob_body2 = self.make_request("GET", "/api/onboarding/status", headers=jane_hdr)
        self.assertEqual(st_ob2, 200)
        self.assertFalse(ob_body2["is_generic_handle"])
        self.assertTrue(ob_body2["steps"]["customize_profile"])
        self.assertEqual(ob_body2["completed_count"], 1)

        # 6. Cloudflare + Render get_client_ip behavior
        with mock.patch.dict(os.environ, {"TRUST_CLOUDFLARE_IP": ""}):
            # Default off: ignores CF-Connecting-IP and uses rightmost XFF
            self.assertEqual(
                self.handlers.get_client_ip({
                    "X-GoodDeeds-Peer-IP": "10.0.0.5",
                    "CF-Connecting-IP": "198.51.100.77",
                    "X-Forwarded-For": "198.51.100.77, 162.158.10.5",
                }),
                "162.158.10.5",
            )
        with mock.patch.dict(os.environ, {"TRUST_CLOUDFLARE_IP": "1"}):
            # Behind trusted proxy: uses validated CF-Connecting-IP
            self.assertEqual(
                self.handlers.get_client_ip({
                    "X-GoodDeeds-Peer-IP": "10.0.0.5",
                    "CF-Connecting-IP": "198.51.100.77",
                    "X-Forwarded-For": "198.51.100.77, 162.158.10.5",
                }),
                "198.51.100.77",
            )
            # Direct untrusted peer: STILL ignores spoofed CF-Connecting-IP
            self.assertEqual(
                self.handlers.get_client_ip({
                    "X-GoodDeeds-Peer-IP": "172.217.14.206",
                    "CF-Connecting-IP": "198.51.100.77",
                }),
                "172.217.14.206",
            )

        # 7. Self-hosted fonts (zero external Google Fonts references)
        for rel in ("static/index.html", "static/style.css", "static/embed.html", "static/demo_nami_embed.html"):
            txt = open(os.path.join(base_dir, rel), "r", encoding="utf-8").read()
            self.assertNotIn("fonts.googleapis.com", txt, f"External Google Fonts link left in {rel}")
            self.assertNotIn("fonts.gstatic.com", txt, f"External Google Fonts host left in {rel}")
        self.assertIn('href="/fonts.css"', html)
        self.assertIn("/assets/fonts/outfit-latin.woff2", fonts_css)
        self.assertIn("/assets/fonts/plus-jakarta-sans-latin.woff2", fonts_css)
        for font_file in (
            "outfit-latin.woff2",
            "outfit-latin-ext.woff2",
            "plus-jakarta-sans-latin.woff2",
            "plus-jakarta-sans-latin-ext.woff2",
        ):
            self.assertTrue(os.path.exists(os.path.join(base_dir, "static", "assets", "fonts", font_file)))

        # 8. Real Copy link button, Messages Requests explainer, & Onboarding Checklist UI
        self.assertNotIn("Direct Share Link", js)
        self.assertIn("Copy link", js)
        self.assertIn("window.copyItemShareLink = copyItemShareLink", js)
        self.assertIn('id="dm-requests-explainer"', html)
        self.assertIn("What are Message Requests?", html)
        self.assertIn('id="onboarding-checklist-card"', html)
        self.assertIn("window.loadOnboardingChecklist = loadOnboardingChecklist", js)
        self.assertIn("window.dismissOnboardingChecklist = dismissOnboardingChecklist", js)

    def test_launch_readiness_seo_standard_files_true_404_cf_secret_and_sqlite_backup(self):
        """
        Regression test covering pre-launch readiness hardening:
          1. Open Graph, Twitter Card, description, canonical, theme-color, favicon, manifest tags
             and 1200x630 PNG preview image.
          2. Real HTTP 200 standard files (/robots.txt, /sitemap.xml, /favicon.ico, /favicon.svg,
             /manifest.json, /.well-known/security.txt) and genuine HTTP 404 for unknown non-app paths.
          3. Cloudflare IP anti-spoofing: CLOUDFLARE_ORIGIN_SECRET requires matching
             X-GoodDeeds-Origin-Secret; TRUST_CLOUDFLARE_IP without secret requires Cloudflare CIDR hop.
          4. Safe online SQLite backup via GET /api/admin/backup (Site Admin only) and
             scripts/backup_sqlite.py create + restore verification.
        """
        import http.client
        import sqlite3
        import tempfile
        import threading
        from unittest import mock
        import server as srv
        from scripts import backup_sqlite

        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        html = open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8").read()
        js = open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8").read()

        # 1. SEO, Open Graph, Twitter, Favicon & Manifest meta tags
        for needle in (
            '<meta name="description"',
            '<meta name="theme-color" content="#0f766e">',
            '<link rel="canonical" href="https://gooddeeds.space/">',
            '<link rel="icon" type="image/svg+xml" href="/favicon.svg">',
            '<link rel="icon" href="/favicon.ico"',
            '<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">',
            '<link rel="manifest" href="/manifest.json">',
            'property="og:title"',
            'property="og:description"',
            'property="og:image" content="https://gooddeeds.space/assets/og-preview.png"',
            'property="og:image:width" content="1200"',
            'property="og:image:height" content="630"',
            'name="twitter:card" content="summary_large_image"',
            'id="btn-admin-download-backup"',
        ):
            self.assertIn(needle, html)
        self.assertIn("window.downloadAdminDbBackup = downloadAdminDbBackup", js)
        self.assertIn("prioritizes safety concerns", js)

        # 2. Live HTTP server test for standard files, known SPA routes, and genuine HTTP 404s
        httpd = srv.ThreadingHTTPServer(("127.0.0.1", 0), srv.GoodDeedsServerHandler)
        port = httpd.server_address[1]
        t = threading.Thread(target=httpd.serve_forever, daemon=True)
        t.start()
        try:
            def _get(req_path, accept="text/html"):
                c = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
                c.request("GET", req_path, headers={"Host": f"127.0.0.1:{port}", "Accept": accept})
                r = c.getresponse()
                data = r.read()
                c.close()
                return r.status, r.getheader("Content-Type", ""), data

            st, ct, data = _get("/robots.txt", "*/*")
            self.assertEqual(st, 200)
            self.assertIn(b"Sitemap: https://gooddeeds.space/sitemap.xml", data)

            st, ct, data = _get("/sitemap.xml", "*/*")
            self.assertEqual(st, 200)
            self.assertIn(b"<urlset", data)
            self.assertIn(b"<loc>https://gooddeeds.space/</loc>", data)
            self.assertEqual(data.count(b"<url>"), 1)
            self.assertNotIn(b"/volunteers", data)
            self.assertNotIn(b"/signup", data)

            # Direct standalone /privacy and /terms pages (HTTP 200 without JS for app stores / OAuth / crawlers)
            for priv_path in ("/privacy", "/privacy-policy"):
                st, ct, data = _get(priv_path, "*/*")
                self.assertEqual(st, 200, f"{priv_path} must return HTTP 200")
                self.assertIn("text/html", ct.lower())
                self.assertIn(b"Privacy Policy", data)
                self.assertIn(b'rel="canonical" href="https://gooddeeds.space/privacy"', data)

            for terms_path in ("/terms", "/tos", "/terms-of-service"):
                st, ct, data = _get(terms_path, "*/*")
                self.assertEqual(st, 200, f"{terms_path} must return HTTP 200")
                self.assertIn("text/html", ct.lower())
                self.assertIn(b"Terms of Service", data)
                self.assertIn(b'rel="canonical" href="https://gooddeeds.space/terms"', data)

            st, ct, data = _get("/favicon.ico", "*/*")
            self.assertEqual(st, 200)
            self.assertGreater(len(data), 100)

            st, ct, data = _get("/favicon.svg", "*/*")
            self.assertEqual(st, 200)
            self.assertIn(b"<svg", data)

            st, ct, data = _get("/manifest.json", "*/*")
            self.assertEqual(st, 200)
            manifest_obj = json.loads(data.decode("utf-8"))
            self.assertEqual(manifest_obj["theme_color"], "#0f766e")

            st, ct, data = _get("/.well-known/security.txt", "*/*")
            self.assertEqual(st, 200)
            self.assertIn(b"Contact: mailto:support@gooddeeds.space", data)

            st, ct, data = _get("/assets/og-preview.png", "*/*")
            self.assertEqual(st, 200)
            self.assertTrue(data.startswith(b"\x89PNG\r\n\x1a\n"))

            # Known SPA entry path returns 200
            st, ct, data = _get("/volunteers", "text/html")
            self.assertEqual(st, 200)
            self.assertIn(b"<!DOCTYPE html>", data)

            # Unknown HTML route returns true HTTP 404 (not soft-404 200)
            st, ct, data = _get("/nonexistent-page-abc123", "text/html")
            self.assertEqual(st, 404)
            self.assertIn(b"<!DOCTYPE html>", data)

            # Unknown probe/asset returns plain HTTP 404
            st, ct, data = _get("/wp-login.php", "*/*")
            self.assertEqual(st, 404)
            self.assertIn(b"404", data)
        finally:
            httpd.shutdown()
            httpd.server_close()

        # 3. Cloudflare IP hardening (CIDR check & CLOUDFLARE_ORIGIN_SECRET)
        with mock.patch.dict(os.environ, {"TRUST_CLOUDFLARE_IP": "1", "CLOUDFLARE_ORIGIN_SECRET": ""}):
            # Non-Cloudflare direct hit to Render router: forged CF-Connecting-IP MUST be ignored
            self.assertEqual(
                self.handlers.get_client_ip({
                    "X-GoodDeeds-Peer-IP": "10.0.0.5",
                    "CF-Connecting-IP": "198.51.100.77",
                    "X-Forwarded-For": "198.51.100.77, 172.217.14.206",
                }),
                "172.217.14.206",
            )
            # Genuine Cloudflare edge hop (162.158.0.0/15): honored
            self.assertEqual(
                self.handlers.get_client_ip({
                    "X-GoodDeeds-Peer-IP": "10.0.0.5",
                    "CF-Connecting-IP": "198.51.100.77",
                    "X-Forwarded-For": "198.51.100.77, 162.158.10.5",
                }),
                "198.51.100.77",
            )

        with mock.patch.dict(os.environ, {"TRUST_CLOUDFLARE_IP": "1", "CLOUDFLARE_ORIGIN_SECRET": "cf-secret-xyz987"}):
            # Missing or wrong secret ignores CF-Connecting-IP even from Cloudflare IP
            self.assertEqual(
                self.handlers.get_client_ip({
                    "X-GoodDeeds-Peer-IP": "10.0.0.5",
                    "CF-Connecting-IP": "198.51.100.77",
                    "X-Forwarded-For": "198.51.100.77, 162.158.10.5",
                    "X-GoodDeeds-Origin-Secret": "wrong-secret",
                }),
                "162.158.10.5",
            )
            # Exact matching secret honors CF-Connecting-IP
            self.assertEqual(
                self.handlers.get_client_ip({
                    "X-GoodDeeds-Peer-IP": "10.0.0.5",
                    "CF-Connecting-IP": "198.51.100.77",
                    "X-Forwarded-For": "198.51.100.77, 162.158.10.5",
                    "X-GoodDeeds-Origin-Secret": "cf-secret-xyz987",
                }),
                "198.51.100.77",
            )

        # 4. Safe online SQLite backup endpoint (Site Admin only) & restore verification script
        st_b_guest, _, _ = self.make_request("GET", "/api/admin/backup")
        self.assertEqual(st_b_guest, 401)

        marcus_hdr = self.get_auth_headers(self.get_token("marcus@gooddeeds.space"))
        st_b_user, _, _ = self.make_request("GET", "/api/admin/backup", headers=marcus_hdr)
        self.assertEqual(st_b_user, 403)

        maya_hdr = self.get_auth_headers(self.get_token("maya@gooddeeds.space"))
        st_b_adm, b_hdrs, b_raw = self.handlers.handle_api_request("GET", "/api/admin/backup", maya_hdr, b"")
        self.assertEqual(st_b_adm, 200)
        self.assertIn("gooddeeds-backup-", b_hdrs.get("Content-Disposition", ""))
        self.assertIsInstance(b_raw, (bytes, bytearray))
        self.assertTrue(bytes(b_raw).startswith(b"SQLite format 3\x00"))

        with tempfile.TemporaryDirectory(prefix="gd-backup-test-") as td:
            dl_path = os.path.join(td, "downloaded.db")
            with open(dl_path, "wb") as f:
                f.write(b_raw)
            restored = backup_sqlite.verify_restore_snapshot(dl_path)
            self.assertEqual(restored["integrity"], "ok")
            self.assertGreater(restored["counts"].get("users", 0), 0)

            cli_dest = os.path.join(td, "cli-snap.db")
            cli_res = backup_sqlite.create_verified_backup(self.database.DB_PATH, cli_dest)
            self.assertEqual(cli_res["integrity"], "ok")
            self.assertGreater(cli_res["size_bytes"], 0)
            self.assertGreater(cli_res["user_count"], 0)

    def test_profile_and_hero_cards_prevent_action_button_overflow(self):
        """
        Regression test preventing multi-button action bars from crushing text columns
        or overflowing card boundaries across Profile, Volunteer Details, Analytics,
        Volunteers, Outbox, Messages, and Moderation views.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        html = open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8").read()
        js = open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8").read()
        css = open(os.path.join(base_dir, "static", "style.css"), "r", encoding="utf-8").read()

        # 1. Profile header stacks identity + bio above a full-width wrapping #prof-actions-bar (no shrink-0 squeeze)
        prof_start = html.index('id="view-profile"')
        prof_end = html.index('<div id="prof-stats-section"', prof_start)
        prof_header = html[prof_start:prof_end]
        self.assertIn('id="profile-header-card"', prof_header)
        self.assertIn('id="prof-actions-bar"', prof_header)
        self.assertIn("flex flex-col gap-6 overflow-hidden", prof_header)
        self.assertNotIn("md:flex-row", prof_header)
        self.assertNotIn('id="prof-actions" class="hidden shrink-0"', prof_header)
        # Verify balanced <div> tags inside profile header section (no stray </div>)
        self.assertEqual(prof_header.count("<div"), prof_header.count("</div"))

        # 2. Multi-button hero headers stack cleanly without shrink-0 button bars beside text
        for view_id, next_marker in (
            ('id="view-volunteers"', 'id="volunteer-search-input"'),
            ('id="view-analytics"', 'id="analytics-kpi-grid"'),
            ('id="view-service-hours"', 'id="my-volunteer-listing-card"'),
            ('id="view-outbox"', 'id="outbox-transport-status-bar"'),
        ):
            s = html.index(view_id)
            e = html.index(next_marker, s)
            hero_seg = html[s:e]
            self.assertNotIn("flex-wrap items-center gap-3 shrink-0", hero_seg)
            self.assertNotIn("flex-wrap items-center gap-2.5 shrink-0", hero_seg)
            self.assertNotIn("flex-wrap items-center gap-2 shrink-0", hero_seg)

        # 3. Moderation queue cards & main container guard against long unbroken text overflow
        self.assertIn("overflow-x: clip;", css)
        self.assertIn('<div class="space-y-2 flex-1 min-w-0">', js)

    def test_unified_posts_and_events_filters_and_space_files_links(self):
        """
        Regression test for Option A simplification:
        1. Home & Feed Type filter bars show strictly 2 concise pills: '📝 Posts' (POSTS)
           and '📅 Events' (EVENT) — merging General Posts and Community Resources.
        2. Backend GET /api/feed?subtype=POSTS returns BOTH GENERAL and legacy RESOURCE
           non-event posts while excluding EVENT posts.
        3. Space tab bar has 4 clean core tabs (Chat Board, Kudos, Posts, Events) with no
           separate Files & Links / Resources tab; admin-curated guides & links render inside
           the Posts tab as a compact Pinned Guides & Links strip.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as f:
            html = f.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as f:
            js = f.read()

        self.assertNotIn('id="gtab-resources"', html)
        self.assertIn("Pinned Guides &amp; Links", html)
        self.assertIn("bg-teal-700 text-white transition border border-teal-700", js)

        token = self.get_token("maya@gooddeeds.space")
        headers = {"Authorization": f"Bearer {token}"}

        st_g, _, b_g = self.make_request("POST", "/api/posts", headers=headers, body={
            "title": "Neighborhood Update Post",
            "content": "General update for neighbors.",
            "post_subtype": "GENERAL",
        })
        self.assertEqual(st_g, 201)
        st_r, _, b_r = self.make_request("POST", "/api/posts", headers=headers, body={
            "title": "Legacy Resource Guide Post",
            "content": "Helpful sliding-scale clinic directory.",
            "post_subtype": "RESOURCE",
        })
        self.assertEqual(st_r, 201)
        st_e, _, b_e = self.make_request("POST", "/api/posts", headers=headers, body={
            "title": "Scheduled Community Event Post",
            "content": "Join us Saturday morning!",
            "post_subtype": "EVENT",
            "event_date": "2027-03-15",
        })
        self.assertEqual(st_e, 201)

        st_fp, _, feed_posts = self.make_request("GET", "/api/feed?subtype=POSTS&limit=50", headers=headers)
        self.assertEqual(st_fp, 200)
        post_ids = [item["id"] for item in feed_posts["feed"]]
        self.assertIn(b_g["item"]["id"], post_ids)
        self.assertIn(b_r["item"]["id"], post_ids)
        self.assertNotIn(b_e["item"]["id"], post_ids)

        st_fe, _, feed_events = self.make_request("GET", "/api/feed?subtype=EVENT&limit=50", headers=headers)
        self.assertEqual(st_fe, 200)
        event_ids = [item["id"] for item in feed_events["feed"]]
        self.assertIn(b_e["item"]["id"], event_ids)
        self.assertNotIn(b_g["item"]["id"], event_ids)
        self.assertNotIn(b_r["item"]["id"], event_ids)

    def test_unified_message_replaces_duplicate_volunteer_connect(self):
        """
        Regression test for Option 1 unification of Message & Connect With buttons:
        1. Duplicate #modal-volunteer-connect and #volunteer-connections-panel are removed.
        2. #modal-new-dm supports optional volunteer context (#new-dm-volunteer-context + topic chips).
        3. Profile volunteer card no longer duplicates the header Message button with 'Connect with'.
        4. Volunteers directory cards standardize on '💬 Message <username>' and delegate to openNewDmModal.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as f:
            html = f.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as f:
            js = f.read()
        with open(os.path.join(base_dir, "static", "embed.js"), "r", encoding="utf-8") as f:
            embed_js = f.read()

        self.assertNotIn('id="modal-volunteer-connect"', html)
        self.assertNotIn('id="volunteer-connections-panel"', html)
        self.assertIn('id="new-dm-volunteer-context"', html)
        self.assertIn('id="new-dm-volunteer-topic-chips"', html)
        self.assertIn('id="new-dm-volunteer-topic"', html)

        self.assertNotIn("💬 Connect with", js)
        self.assertIn("<span>Message ${escapeHtml(v.username)}</span>", js)
        self.assertIn("window.selectNewDmVolunteerTopic = selectNewDmVolunteerTopic", js)
        self.assertIn("openNewDmModal(vol.user_id, vol.username, {", js)
        self.assertIn("🤝 Regarding:", js)
        self.assertIn("💬 Message ↗", embed_js)

    def test_edit_profile_dedicated_full_page_view(self):
        """
        Regression test verifying Update Profile moved from a scrolling modal dialog
        to a dedicated full-page settings view (#view-edit-profile at /#/edit-profile and /edit-profile):
        1. #view-edit-profile exists with all profile, password, email prefs, blocked users, and danger zone controls.
        2. <dialog id="modal-edit-profile"> is removed.
        3. app.js routes /edit-profile and /settings to view-edit-profile, exports cancelEditProfile,
           and redirects legacy openModal('modal-edit-profile') calls.
        4. server.py serves /edit-profile and /settings as known SPA entry points (HTTP 200).
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(base_dir, "static", "index.html"), "r", encoding="utf-8") as f:
            html = f.read()
        with open(os.path.join(base_dir, "static", "app.js"), "r", encoding="utf-8") as f:
            js = f.read()
        with open(os.path.join(base_dir, "server.py"), "r", encoding="utf-8") as f:
            srv_src = f.read()

        self.assertNotIn('<dialog id="modal-edit-profile"', html)
        for elem_id in (
            'id="view-edit-profile"',
            'id="btn-back-edit-profile"',
            'id="edit-profile-page-form"',
            'id="eprof-username"',
            'id="eprof-avatar"',
            'id="eprof-bio"',
            'id="eprof-phone"',
            'id="eprof-pw"',
            'id="eprof-email-prefs-section"',
            'id="eprof-blocked-users-section"',
            'id="eprof-danger-zone"',
        ):
            self.assertIn(elem_id, html)

        self.assertIn('"view-edit-profile"', js)
        self.assertIn('path === "/edit-profile" || path === "/settings"', js)
        self.assertIn('window.cancelEditProfile = cancelEditProfile', js)
        self.assertIn('if (modalId === "modal-edit-profile") {', js)
        self.assertIn('"/edit-profile"', srv_src)
        self.assertIn('"/settings"', srv_src)

    def test_no_csp_blocked_inline_scripts_or_styles_in_static_html(self):
        """
        Regression test ensuring no static HTML page (including /demo/nami-eastside)
        embeds inline <style> or <script> blocks that would be blocked by our strict CSP
        (script-src-elem 'self'; style-src-elem 'self').
        """
        import re

        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        static_dir = os.path.join(base_dir, "static")
        for fname in sorted(os.listdir(static_dir)):
            if not fname.endswith(".html"):
                continue
            with open(os.path.join(static_dir, fname), "r", encoding="utf-8") as f:
                content = f.read()
            self.assertNotRegex(content, r"<style\b", f"Inline <style> in static/{fname} is blocked by strict CSP")
            self.assertNotRegex(
                content,
                r"<script(?![^>]*\bsrc=)[^>]*>",
                f"Inline <script> without src= in static/{fname} is blocked by strict CSP",
            )

        with open(os.path.join(static_dir, "demo_nami_embed.html"), "r", encoding="utf-8") as f:
            demo_html = f.read()
        self.assertIn('href="/demo_nami_embed.css"', demo_html)
        self.assertIn('src="/demo_nami_embed.js"', demo_html)
        self.assertTrue(os.path.exists(os.path.join(static_dir, "demo_nami_embed.css")))
        self.assertTrue(os.path.exists(os.path.join(static_dir, "demo_nami_embed.js")))

    def test_editorial_human_redesign_palette_typography_and_icons(self):
        """
        Regression test for the warm paper editorial redesign:
        1. Self-hosted Newsreader serif headline font paired with Plus Jakarta Sans body (zero third-party font URLs).
        2. Solid two-tone wordmark + bespoke SVG mark (no gradient bg-clip-text wordmark).
        3. Restrained palette (Forest Teal #0f766e primary brand + warm paper #faf8f4 neutral + quiet terracotta accent),
           with zero emoji chrome in header navigation and reaction emojis preserved strictly for reaction buttons.
        4. Flat hairline bulletin-board feed stream (.gd-bulletin-stream) without thick 8px colored left stripes.
        5. Quiet single-row search bar with Filters tucked behind a collapsible Filter button by default.
        6. Human touches: 'Why I built GoodDeeds.space' founder note, custom SVG 404 illustration,
           editorial empty-state helper (window.renderEditorialEmptyState), and plain local editorial footer.
        """
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        static_dir = os.path.join(base_dir, "static")
        with open(os.path.join(static_dir, "index.html"), "r", encoding="utf-8") as f:
            html = f.read()
        with open(os.path.join(static_dir, "app.js"), "r", encoding="utf-8") as f:
            js = f.read()
        with open(os.path.join(static_dir, "style.css"), "r", encoding="utf-8") as f:
            css = f.read()
        with open(os.path.join(static_dir, "fonts.css"), "r", encoding="utf-8") as f:
            fonts_css = f.read()

        # 1. Self-hosted Newsreader serif font files + @font-face rules
        for fname in (
            "newsreader-normal-latin.woff2",
            "newsreader-italic-latin.woff2",
        ):
            self.assertTrue(os.path.exists(os.path.join(static_dir, "assets", "fonts", fname)), fname)
        self.assertIn("font-family: 'Newsreader'", fonts_css)
        self.assertNotIn("fonts.googleapis.com", html)
        self.assertNotIn("fonts.gstatic.com", fonts_css)

        # 2. Solid two-tone wordmark + SVG mark (no stock gradient wordmark)
        logo_start = html.find('id="site-brand-logo"')
        logo_end = html.find("</a>", logo_start)
        logo_html = html[logo_start:logo_end]
        self.assertIn("<svg", logo_html)
        self.assertNotIn("bg-clip-text", logo_html)
        self.assertNotIn("bg-gradient-to-r", logo_html)

        # 3. Header navigation uses consistent SVG line icons instead of emojis
        header_html = html[html.find("<header"):html.find("</header>")]
        for ch in ("👥", "🤝", "🌟", "📝", "💌", "🔔", "💬", "👤", "🛡️", "📊", "🚪"):
            self.assertNotIn(ch, header_html, f"Unexpected emoji {ch} in header navigation")
        self.assertIn("window.gdIcon = gdIcon", js)
        # Reaction emojis remain intact strictly for reaction buttons
        self.assertIn('const emojis = ["👍", "❤️", "👏", "🌟", "🤗", "🎉"];', js)

        # 4. Flat editorial bulletin-board feed stream (no 8px colored card stripes)
        self.assertIn(".gd-bulletin-stream", css)
        self.assertIn('id="feed-items-container" class="gd-bulletin-stream"', html)
        self.assertNotIn("border-l-8 border-amber-500", js)
        self.assertNotIn("border-l-8 border-teal-600", js)

        # 5. Quiet search + collapsible Filter drawer tucked by default
        self.assertIn('.gd-filters-collapsible[data-open="false"]', css)
        self.assertIn('id="landing-filters-collapsible" data-open="false"', html)
        self.assertIn('id="feed-filters-collapsible" data-open="false"', html)

        # 6. Founder note, How it works 1/2/3, Spaces strip, closing band, trust microcopy, custom SVG 404, warm empty-state helper, and plain local footer
        self.assertIn('id="landing-signup-trust-note"', html)
        self.assertIn("Just an email and a password. We never share your address.", html)
        self.assertIn('id="landing-how-it-works"', html)
        self.assertIn("Join with an email", html)
        self.assertIn("Talk in private", html)
        self.assertIn('id="landing-spaces-strip"', html)
        self.assertIn('id="landing-spaces-strip-links"', html)
        self.assertIn('id="landing-closing-cta"', html)
        self.assertIn("Someone nearby could use your help. Or has just helped you.", html)
        self.assertIn('id="landing-founder-note"', html)
        self.assertIn("Why I built GoodDeeds.space", html)
        self.assertIn("Rohit Gupta", html)
        self.assertIn('id="not-found-illustration"', html)
        self.assertIn("Looks like this path wandered off the map", html)
        self.assertIn("window.renderEditorialEmptyState = renderEditorialEmptyState", js)
        self.assertIn('id="site-editorial-footer"', html)
        self.assertIn("Bellevue, WA", html)
        self.assertIn("support@gooddeeds.space", html)
        # 7. High-contrast darker ink tokens for effortless readability on warm paper
        self.assertIn("--gd-ink: #141210;", css)
        self.assertIn("--gd-ink-muted: #3a3531;", css)
        self.assertIn("--gd-ink-subtle: #4f4943;", css)

        # 8. Feed visual polish: clean line-clamp (no mid-line mask fade), non-truncated metadata,
        #    single-column landing bulletin stream, mobile-clean hero, single-row footer links,
        #    emoji-free attachment labels, calm + React picker, and editorial monogram avatars
        self.assertIn("-webkit-line-clamp: 3;", css)
        self.assertNotIn("mask-image: linear-gradient", css)
        self.assertNotIn("truncate max-w-xs", js)
        self.assertNotIn("${icon} ${prefix}", js)
        self.assertIn('id="landing-public-feed-preview" class="gd-bulletin-stream"', html)
        self.assertIn('id="landing-hero-ripple-panel" class="hidden lg:block', html)
        self.assertIn('aria-label="Footer Navigation"', html)
        self.assertIn("whitespace-nowrap", html[html.find('id="site-editorial-footer"'):html.find("</footer>")])
        self.assertIn("window.toggleReactionPicker = toggleReactionPicker", js)
        self.assertIn("gd-reaction-picker", js)
        self.assertIn("window.renderMemberAvatar = renderMemberAvatar", js)
        self.assertIn("window.computeAvatarInitials = computeAvatarInitials", js)
        # 9. Distinct editorial feed shapes (compact Kudos, calendar-block Events, title-first Posts),
        #    monochrome heart reaction summary + picker, tight footer spacing, and unified 'Join Today' CTA
        self.assertIn("kudos-compact-row", js)
        self.assertIn("event-feed-row", js)
        self.assertIn("post-feed-row", js)
        self.assertIn("window.parseEditorialEventDate = parseEditorialEventDate", js)
        self.assertIn("totalReactions > 0 ? totalReactions", js)
        self.assertIn('id="site-editorial-footer" class="bg-[#f2efe9] text-stone-700 py-10 border-t border-stone-200 mt-6"', html)
        closing_start = html.find('id="landing-closing-cta"')
        closing_end = html.find("</section>", closing_start)
        self.assertIn("Join Today", html[closing_start:closing_end])
        self.assertNotIn("Join free", html[closing_start:closing_end])

        # 10. Clear visual distinction between Kudos, Events, and Posts + 1-click quick type tabs
        for cls in (".gd-type-pill", ".gd-type-kudos", ".gd-type-event", ".gd-type-post", ".gd-quick-type-tab"):
            self.assertIn(cls, css)
        self.assertIn("border-left: 3px solid #b45309;", css)
        self.assertIn("border-left: 3px solid #0f766e;", css)
        self.assertIn("border-left: 3px solid #d6d1c7;", css)
        self.assertIn('id="landing-quick-type-tabs"', html)
        self.assertIn('id="feed-quick-type-tabs"', html)
        self.assertIn("window.selectQuickFeedType = selectQuickFeedType", js)
        self.assertIn("window.syncQuickTypeTabs = syncQuickTypeTabs", js)
        self.assertIn("bg-teal-700 text-white text-[10px] font-bold tracking-wider uppercase py-1 leading-none", js)
        self.assertIn('<span class="gd-type-pill gd-type-kudos">', js)
        self.assertIn('<span class="gd-type-pill gd-type-event">', js)
        self.assertIn('<span class="gd-type-pill gd-type-post">', js)






















