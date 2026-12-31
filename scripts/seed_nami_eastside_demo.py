#!/usr/bin/env python3
"""
Idempotently populates a polished NAMI Eastside demo Space (Group #6), realistic
Eastside classes (Family-to-Family, Peer-to-Peer, NAMI En Español, Youth Ambassadors,
Mental Health First Aid), searchable resource guides, heartfelt Kudos, Space Chat,
Eastside volunteer listings, and realistic 7-day 1st-party analytics in local gooddeeds.db.

Run safely anytime:
    python3 scripts/seed_nami_eastside_demo.py
"""

import base64
import datetime
import json
import os
import sqlite3
import sys

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT_DIR)

from email_templates import load_dotenv_file
if os.environ.get("GOODDEEDS_SKIP_DOTENV") != "1":
    load_dotenv_file()

from database import DB_PATH, init_db, seed_demo_service_hours


def _make_txt_data_uri(filename: str, body_text: str) -> str:
    encoded = base64.b64encode(body_text.encode("utf-8")).decode("ascii")
    return f"data:text/plain;name={filename};base64,{encoded}"


def seed_nami_eastside():
    init_db()
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()

    # 1. Locate or update Group #6 -> "💙 NAMI Eastside"
    row = cur.execute("SELECT id FROM groups WHERE id = 6").fetchone()
    if not row:
        row = cur.execute("SELECT id FROM groups WHERE LOWER(name) LIKE '%nami%' ORDER BY id LIMIT 1").fetchone()
    if row:
        nami_gid = int(row["id"])
        cur.execute(
            """
            UPDATE groups
            SET name = ?, description = ?, themes = ?, icon_url = ?
            WHERE id = ?
            """,
            (
                "💙 NAMI Eastside",
                (
                    "National Alliance on Mental Illness serving Eastern King County — Bellevue, Redmond, Kirkland, "
                    "Issaquah, Bothell, Kenmore & Sammamish. Free peer-led support groups, Family-to-Family & Peer-to-Peer "
                    "classes, safeTALK suicide prevention, NAMI En Español, Youth Ambassadors, and Eastside resource navigation. "
                    "Office: 16305 NE 87th St, Suite 122, Redmond, WA • (425) 885-6264 • www.namieastside.org"
                ),
                json.dumps(["Wellbeing & Care", "Community & Action"]),
                "/assets/spaces/space-nami.svg",
                nami_gid,
            ),
        )
    else:
        cur.execute(
            """
            INSERT INTO groups (name, description, themes, icon_url)
            VALUES (?, ?, ?, ?)
            """,
            (
                "💙 NAMI Eastside",
                (
                    "National Alliance on Mental Illness serving Eastern King County — Bellevue, Redmond, Kirkland, "
                    "Issaquah, Bothell, Kenmore & Sammamish. Free peer-led support groups, Family-to-Family & Peer-to-Peer "
                    "classes, NAMI En Español, Youth Ambassadors, and Eastside resource navigation."
                ),
                json.dumps(["Wellbeing & Care", "Community & Action"]),
                "/assets/spaces/space-nami.svg",
            ),
        )
        nami_gid = int(cur.lastrowid)

    # Ensure demo users exist and are members of NAMI Eastside (Maya & Elena as Space Admins)
    users_by_name = {
        r["username"]: int(r["id"])
        for r in cur.execute("SELECT id, username FROM users").fetchall()
    }
    maya_id = users_by_name.get("Maya_Lin", 1)
    marcus_id = users_by_name.get("Marcus_Vance", maya_id)
    elena_id = users_by_name.get("Elena_Wellness", maya_id)
    arthur_id = users_by_name.get("Arthur_74", maya_id)
    priya_id = users_by_name.get("Dr_Priya_Nair", maya_id)
    samir_id = users_by_name.get("Samir_Patel", maya_id)
    rosa_id = users_by_name.get("Rosa_Delgado", maya_id)
    chloe_id = users_by_name.get("Chloe_Green", maya_id)

    for uid, is_adm in (
        (maya_id, 1),
        (elena_id, 1),
        (rosa_id, 0),
        (chloe_id, 0),
        (priya_id, 0),
        (samir_id, 0),
        (arthur_id, 0),
        (marcus_id, 0),
    ):
        cur.execute(
            """
            INSERT INTO group_members (group_id, user_id, is_admin)
            VALUES (?, ?, ?)
            ON CONFLICT(group_id, user_id) DO UPDATE SET is_admin = MAX(is_admin, excluded.is_admin)
            """,
            (nami_gid, uid, is_adm),
        )

    # 2. Searchable attachment documents (clean text/plain base64 + extracted_text for Smart Chat Search)
    f2f_doc_text = (
        "NAMI EASTSIDE — FAMILY-TO-FAMILY 8-WEEK FREE COURSE SYLLABUS (WINTER 2027)\n"
        "==========================================================================\n"
        "Location: Bellevue Regional Library (Room 1) + Eastside Zoom Hybrid\n"
        "Schedule: Thursdays starting Jan 14, 2027 • 6:30 PM – 9:00 PM (8 consecutive weeks)\n"
        "Cost: 100% Free (supported by King County MIDD Tax & Eastside community donors)\n"
        "Topics Covered:\n"
        "- Session 1-2: Navigating diagnoses, empathy, and trauma-informed family communication\n"
        "- Session 3-4: Evidence-based treatments, medication literacy, and recovery pathways\n"
        "- Session 5-6: Problem-solving workshops, boundary setting, and crisis preparation plan\n"
        "- Session 7-8: Local King County clinics, housing/legal advocacy, and caregiver self-care\n"
        "Registration: education@nami-eastside.org | (425) 885-6264 | 16305 NE 87th St, Suite 122, Redmond, WA\n"
    )
    espanol_doc_text = (
        "NAMI EN ESPAÑOL — GUÍA DE APOYO FAMILIAR Y RECURSOS DEL EASTSIDE (KING COUNTY)\n"
        "=============================================================================\n"
        "Grupo de Apoyo Familiar (Gratis y Confidencial): Martes 19 de Enero 2027, 6:00 PM – 7:30 PM\n"
        "Ubicación: Redmond Library y Zoom bilingüe (Bellevue, Redmond, Kirkland, Issaquah, Bothell)\n"
        "Líneas de Crisis 24/7 en Español:\n"
        "- Línea 988 de Prevención del Suicidio y Crisis: Llame o envíe texto al 988 (Oprima 2 para Español)\n"
        "- King County Crisis Connections: 866-427-4747 (intérpretes gratuitos en español)\n"
        "- Sea Mar Community Health Centers (Bellevue / Eastside): Consejería bilingüe con escala móvil\n"
        "- HealthPoint Redmond & Bothell: Salud conductual bilingüe para familias sin seguro o con Apple Health\n"
        "Contacto NAMI En Español: Rosa Delgado • espanol@nami-eastside.org • (425) 885-6264\n"
    )
    nav_guide_text = (
        "NAMI EASTSIDE — 2027 COMMUNITY MENTAL HEALTH RESOURCE NAVIGATION DIRECTORY\n"
        "==========================================================================\n"
        "Serving Bellevue, Redmond, Kirkland, Issaquah, Bothell, Kenmore, Woodinville & Sammamish.\n"
        "1. IMMEDIATE 24/7 CRISIS SUPPORT:\n"
        "   - 988 Suicide & Crisis Lifeline: Call or Text 988 (24/7, free, confidential, English & Spanish)\n"
        "   - King County 24-Hour Crisis Line (Crisis Connections): 866-427-4747\n"
        "   - WA Teen Link (Youth Peer Support): 866-833-6546 (6 PM - 10 PM daily)\n"
        "   - Crisis Text Line: Text HOME to 741741\n"
        "2. EASTSIDE SLIDING-SCALE & COMMUNITY BEHAVIORAL HEALTH CLINICS:\n"
        "   - Sound Health (Bellevue & Redmond): Outpatient therapy, youth counseling, Apple Health & sliding scale\n"
        "   - HealthPoint (Redmond & Bothell): Integrated primary + behavioral care, bilingual Spanish staff\n"
        "   - Sea Mar Behavioral Health (Bellevue): Culturally responsive bilingual Spanish counseling\n"
        "   - Youth Eastside Services (YES — Bellevue, Kirkland, Redmond): Youth & family counseling ages 0-22\n"
        "   - Friends of Youth (Issaquah & Redmond): Youth counseling, shelter, and school-based support\n"
        "   - EvergreenHealth & Overlake Behavioral Health: Intensive outpatient and psychiatric evaluation\n"
        "3. FREE NAMI EASTSIDE NAVIGATION & PROGRAMS:\n"
        "   - Call NAMI Eastside Resource Specialists: (425) 885-6264 | info@nami-eastside.org\n"
        "   - Office: 16305 NE 87th Street, Suite 122, Redmond, WA 98052\n"
        "   - Funded in part by King County MIDD Behavioral Health Sales Tax & VSHSL.\n"
    )
    youth_doc_text = (
        "NAMI EASTSIDE YOUTH AMBASSADOR TEAM & ENDING THE SILENCE (2027)\n"
        "===============================================================\n"
        "Empowering high school & college students across Bellevue, Lake Washington, Issaquah & Northshore SDs.\n"
        "- Monthly Youth Ambassador Leadership Circle: Peer advocacy, anti-stigma storytelling, school tabling\n"
        "- NAMI Ending the Silence Presentations: Free 50-minute assemblies for students, parents, and teachers\n"
        "- Volunteer Service Hours: Verified community service hours eligible for high school graduation & college apps\n"
        "Contact: Chloe Green (Youth Ambassador Lead) • youth@nami-eastside.org | (425) 885-6264\n"
    )

    # 3. Idempotently insert NAMI Eastside realistic Events, Resources & Kudos
    nami_posts = [
        {
            "item_type": "POST",
            "author_id": elena_id,
            "recipient_id": None,
            "title": "2027 NAMI Eastside Annual Member Meeting & Annual Award Nominations",
            "content": (
                "Join NAMI Eastside for our 2027 Annual Member Meeting on Saturday, January 30, 2027 at 10:30 AM "
                "at the Together Center in Redmond. We'll review highlights from 2026, celebrate our NAMI Eastside "
                "Annual Award winners, and share our 2027 priorities — with snacks and coffee provided!\n\n"
                "- **Register to Attend:** [Register for the 2027 Annual Member Meeting](https://namieastside.app.neoncrm.com/nx/portal/neonevents/events?path=%2Fportal%2Fevents%2F70297) "
                "(thank you for registering in advance so we have plenty of snacks and coffee!)\n"
                "- **Annual Awards:** Know a mental health champion who deserves recognition? "
                "[Nominate someone for one of NAMI Eastside's Annual Awards](https://forms.gle/dgJpcWPc1ddna2Sv7)"
            ),
            "theme": "Community & Action",
            "post_subtype": "EVENT,RESOURCE",
            "event_date": "2027-01-30",
            "event_time": "10:30 AM",
            "target_audience": "NAMI Eastside Members, Families, Volunteers & Eastside Community",
            "target_geography": "Together Center, Redmond, WA",
            "contact_info": "Marc Oommen, Executive Director — Marc@nami-eastside.org | (425) 885-6264 | www.namieastside.org",
            "category": "Health & Wellness",
            "resource_url": json.dumps([
                "https://namieastside.app.neoncrm.com/nx/portal/neonevents/events?path=%2Fportal%2Fevents%2F70297",
                "https://forms.gle/dgJpcWPc1ddna2Sv7",
            ]),
            "extracted_text": (
                "2027 NAMI Eastside Annual Member Meeting Notice — Saturday, January 30, 2027 at 10:30 AM at the "
                "Together Center in Redmond, WA. Review 2026 highlights, celebrate NAMI Eastside Annual Award winners, "
                "and review 2027 priorities. Snacks and coffee provided. Register on NeonCRM: "
                "https://namieastside.app.neoncrm.com/nx/portal/neonevents/events?path=%2Fportal%2Fevents%2F70297 "
                "Nominate a mental health champion for NAMI Eastside Annual Awards: https://forms.gle/dgJpcWPc1ddna2Sv7 "
                "Contact Marc Oommen, Executive Director, Marc@nami-eastside.org, 425-885-6264, www.namieastside.org."
            ),
            "created_at": "2026-12-31 16:40:00",
            "reactions": [(maya_id, "🎉"), (elena_id, "❤️"), (rosa_id, "👏"), (chloe_id, "🌟"), (samir_id, "🙌")],
        },
        {
            "item_type": "POST",
            "author_id": elena_id,
            "recipient_id": None,
            "title": "safeTALK Suicide Prevention Class — NAMI Eastside",
            "content": (
                "Join NAMI Eastside for our upcoming safeTALK Suicide Prevention Class. This practical, evidence-based "
                "workshop helps everyday community members recognize invitations for help and connect people experiencing "
                "thoughts of suicide to life-saving support.\n\n"
                "- **Register Online:** [Register for the safeTALK Suicide Prevention Class](https://namieastside.app.neoncrm.com/nx/portal/neonevents/events?path=%2Fportal%2Fevents%2F67961)\n"
                "- **24/7 Support:** If you or someone you know needs immediate help, call or text **988** anytime (free & confidential)."
            ),
            "theme": "Wellbeing & Care",
            "post_subtype": "EVENT,RESOURCE",
            "event_date": "",
            "event_time": "Upcoming 2027 — see registration page for session details",
            "target_audience": "Eastside Community Members, Caregivers, Youth Allies & Faith/Community Leaders",
            "target_geography": "Eastern King County (Redmond, Bellevue, Kirkland & Eastside)",
            "contact_info": "Marc Oommen, Executive Director — Marc@nami-eastside.org | (425) 885-6264 | www.namieastside.org",
            "category": "Health & Wellness",
            "resource_url": json.dumps([
                "https://namieastside.app.neoncrm.com/nx/portal/neonevents/events?path=%2Fportal%2Fevents%2F67961",
            ]),
            "extracted_text": (
                "safeTALK Suicide Prevention Workshop & Class hosted by NAMI Eastside. Evidence-based suicide alertness "
                "training for Eastern King County community members. Register via NeonCRM: "
                "https://namieastside.app.neoncrm.com/nx/portal/neonevents/events?path=%2Fportal%2Fevents%2F67961 "
                "Contact Marc Oommen, Marc@nami-eastside.org, (425) 885-6264, www.namieastside.org."
            ),
            "created_at": "2026-12-31 16:30:00",
            "reactions": [(maya_id, "❤️"), (priya_id, "🙏"), (rosa_id, "👏"), (arthur_id, "🌟")],
        },
        {
            "item_type": "POST",
            "author_id": maya_id,
            "recipient_id": None,
            "title": "\"When Your Adult Child Doesn't Believe They're Sick\" Workshop with Bob Krulish (Feb 2027)",
            "content": (
                "Join NAMI Eastside in February 2027 for a dedicated family workshop with Bob Krulish: "
                "\"When Your Adult Child Doesn't Believe They're Sick.\" Built for parents, families, and caregivers "
                "seeking compassionate communication tools and practical strategies when a loved one does not recognize "
                "their mental health condition.\n\n"
                "- **Details & Registration:** [Register for the Bob Krulish February 2027 Workshop](https://www.theableingmovement.com/nami-eastside-february-2027)"
            ),
            "theme": "Wellbeing & Care",
            "post_subtype": "EVENT,RESOURCE",
            "event_date": "",
            "event_time": "February 2027 — see workshop registration page",
            "target_audience": "Parents, Families & Caregivers of Adult Children",
            "target_geography": "NAMI Eastside / Eastern King County",
            "contact_info": "Marc Oommen, Executive Director — Marc@nami-eastside.org | (425) 885-6264 | www.namieastside.org",
            "category": "Health & Wellness",
            "resource_url": json.dumps([
                "https://www.theableingmovement.com/nami-eastside-february-2027",
            ]),
            "extracted_text": (
                "When Your Adult Child Doesn't Believe They're Sick Workshop with Bob Krulish (The Ableing Movement) "
                "with NAMI Eastside in February 2027. Support for parents and caregivers navigating anosognosia and "
                "communication with adult children. Register: https://www.theableingmovement.com/nami-eastside-february-2027 "
                "Contact Marc Oommen, Marc@nami-eastside.org, (425) 885-6264."
            ),
            "created_at": "2026-12-31 16:20:00",
            "reactions": [(elena_id, "❤️"), (rosa_id, "🙏"), (priya_id, "👏"), (arthur_id, "🤗")],
        },
        {
            "item_type": "POST",
            "author_id": maya_id,
            "recipient_id": None,
            "title": "Annual Paint & Sip with a Purpose: \"The World Within Us\" (Benefiting NAMI Eastside)",
            "content": (
                "Spend a creative evening in Bellevue supporting NAMI Eastside! Join us on Saturday, February 27, 2027 "
                "at Viya Contemporary in Bellevue for the Annual Paint & Sip with a Purpose (\"The World Within Us\"), "
                "hosted in partnership with Whiteflutter, Kizkala, and Viya Contemporary.\n\n"
                "- **Tickets & Event Details:** [Reserve Your Seat — Annual Paint & Sip with a Purpose | The World Within Us](https://www.tickettailor.com/events/whiteflutter/2550600)"
            ),
            "theme": "Community & Action",
            "post_subtype": "EVENT",
            "event_date": "2027-02-27",
            "event_time": "See TicketTailor event page for session times",
            "target_audience": "Eastside Community, Art Lovers & NAMI Eastside Supporters",
            "target_geography": "Viya Contemporary, Bellevue, WA",
            "contact_info": "NAMI Eastside (with Whiteflutter, Kizkala & Viya Contemporary) — Marc@nami-eastside.org | (425) 885-6264",
            "category": "Arts, Culture & Recreation",
            "resource_url": json.dumps([
                "https://www.tickettailor.com/events/whiteflutter/2550600",
            ]),
            "extracted_text": (
                "Annual Paint & Sip with a Purpose: The World Within Us on Saturday, February 27, 2027 in Bellevue at "
                "Viya Contemporary in support of NAMI Eastside, in partnership with Whiteflutter, Kizkala, and Viya "
                "Contemporary. Reserve your seat on TicketTailor: https://www.tickettailor.com/events/whiteflutter/2550600 "
                "Contact Marc Oommen, Marc@nami-eastside.org, (425) 885-6264."
            ),
            "created_at": "2026-12-31 16:10:00",
            "reactions": [(chloe_id, "🎨"), (rosa_id, "❤️"), (samir_id, "🎉"), (elena_id, "🌟")],
        },
        {
            "item_type": "POST",
            "author_id": chloe_id,
            "recipient_id": None,
            "title": "2027 NAMI Eastside Youth Mental Health Conference",
            "content": (
                "NAMI Eastside's 2027 Youth Mental Health Conference is on the horizon! Students, parents, counselors, "
                "and educators across Bellevue, Redmond, Kirkland, Issaquah, Bothell, and Sammamish are invited to "
                "participate in youth-led conversations, wellness workshops, and community resource connections.\n\n"
                "- **More Information & Flyer Details:** Visit [www.namieastside.org](https://www.namieastside.org/) "
                "or reach out to Marc Oommen at Marc@nami-eastside.org or (425) 885-6264."
            ),
            "theme": "Community & Action",
            "post_subtype": "EVENT,RESOURCE",
            "event_date": "",
            "event_time": "2027 — Contact NAMI Eastside for flyer & schedule",
            "target_audience": "Eastside Youth, High School & College Students, Parents & Educators",
            "target_geography": "Eastern King County (Bellevue, Redmond, Kirkland, Issaquah & Sammamish)",
            "contact_info": "Marc Oommen, Executive Director — Marc@nami-eastside.org | (425) 885-6264 | www.namieastside.org",
            "category": "Youth & Mentorship",
            "resource_url": json.dumps([
                "https://www.namieastside.org/",
            ]),
            "extracted_text": (
                "2027 Youth Mental Health Conference hosted by NAMI Eastside for Eastside students, teens, parents, "
                "and educators. Contact Marc Oommen, Executive Director, Marc@nami-eastside.org, (425) 885-6264, "
                "www.namieastside.org."
            ),
            "created_at": "2026-12-31 16:00:00",
            "reactions": [(maya_id, "🌟"), (elena_id, "👏"), (samir_id, "❤️"), (rosa_id, "🎉")],
        },
        {
            "item_type": "POST",
            "author_id": elena_id,
            "recipient_id": None,
            "title": "NAMI Family-to-Family: Free 8-Week Course (Bellevue & Hybrid Zoom)",
            "content": (
                "Join NAMI Eastside's signature evidence-based 8-week educational course designed specifically for "
                "family members, partners, and caregivers of adults living with mental health conditions. "
                "Taught by trained NAMI family facilitators who have lived experience, this 100% free series covers "
                "communication strategies, problem-solving, crisis preparation, navigating King County services, and "
                "caregiver self-care.\n\n"
                "Open to residents of Bellevue, Redmond, Kirkland, Issaquah, Bothell, Kenmore, and Sammamish. "
                "Download the attached Winter 2027 syllabus or reply below with any accessibility questions."
            ),
            "theme": "Wellbeing & Care",
            "post_subtype": "EVENT,RESOURCE",
            "event_date": "2027-01-14",
            "event_time": "6:30 PM - 9:00 PM",
            "target_audience": "Families, Partners & Caregivers of Adults (18+)",
            "target_geography": "Bellevue Regional Library & Eastside Zoom",
            "contact_info": "NAMI Eastside Education — education@nami-eastside.org | (425) 885-6264",
            "category": "Health & Wellness",
            "resource_url": json.dumps([_make_txt_data_uri("NAMI_Eastside_Family_to_Family_Winter2027_Syllabus.txt", f2f_doc_text)]),
            "extracted_text": f2f_doc_text,
            "created_at": "2026-12-18 17:30:00",
        },
        {
            "item_type": "POST",
            "author_id": rosa_id,
            "recipient_id": None,
            "title": "NAMI En Español: Grupo de Apoyo Familiar Bilingüe (Redmond & Zoom)",
            "content": (
                "Un espacio cálido, gratuito y 100% confidencial para familias y cuidadores hispanohablantes en el "
                "Eastside (Redmond, Bellevue, Kirkland, Issaquah y Bothell). Compartimos estrategias prácticas de apoyo, "
                "navegación de clínicas bilingües de escala móvil (Sea Mar, HealthPoint) y cómo acceder a la línea 988 en español.\n\n"
                "English Summary: Free bilingual Spanish-language Family Support Group facilitated by trained NAMI En Español "
                "peers. No diagnosis or registration fee required — all Eastside families welcome!"
            ),
            "theme": "Wellbeing & Care",
            "post_subtype": "EVENT,RESOURCE",
            "event_date": "2027-01-19",
            "event_time": "6:00 PM - 7:30 PM",
            "target_audience": "Spanish-Speaking Families & Caregivers (Familias Hispanohablantes)",
            "target_geography": "Redmond Library & Eastside Zoom",
            "contact_info": "Rosa Delgado (NAMI En Español) — espanol@nami-eastside.org | (425) 885-6264",
            "category": "Health & Wellness",
            "resource_url": json.dumps([_make_txt_data_uri("NAMI_En_Espanol_Eastside_Guia_2027.txt", espanol_doc_text)]),
            "extracted_text": espanol_doc_text,
            "created_at": "2026-12-19 16:00:00",
        },
        {
            "item_type": "POST",
            "author_id": elena_id,
            "recipient_id": None,
            "title": "NAMI Peer-to-Peer Recovery & Wellness Class (Kirkland & Virtual)",
            "content": (
                "A free, confidential 8-session recovery workshop led by trained NAMI peers with lived experience. "
                "Explore practical wellness tools, relapse prevention planning, strengthening support circles, and "
                "advocating for yourself with providers.\n\n"
                "Held Saturday mornings in Kirkland with a parallel Zoom option for anyone across Eastern King County."
            ),
            "theme": "Wellbeing & Care",
            "post_subtype": "EVENT",
            "event_date": "2027-01-23",
            "event_time": "10:00 AM - 12:00 PM",
            "target_audience": "Adults Living with Mental Health Conditions (18+)",
            "target_geography": "Kirkland Community Center & Virtual (Eastside)",
            "contact_info": "Elena_Wellness (Peer Facilitator) — programs@nami-eastside.org",
            "category": "Health & Wellness",
            "resource_url": "",
            "extracted_text": "",
            "created_at": "2026-12-19 18:15:00",
        },
        {
            "item_type": "POST",
            "author_id": chloe_id,
            "recipient_id": None,
            "title": "Youth Ambassador Team & NAMI Ending the Silence — Eastside Schools Kickoff",
            "content": (
                "Calling high school students, parents, and educators across Issaquah, Bellevue, Lake Washington, and "
                "Northshore School Districts! Join our Winter Youth Ambassador kickoff to learn how to bring free "
                "NAMI Ending the Silence presentations to your school, earn verified community service hours, and "
                "connect with teen peer leaders normalizing mental wellness."
            ),
            "theme": "Community & Action",
            "post_subtype": "EVENT,RESOURCE",
            "event_date": "2027-01-28",
            "event_time": "4:00 PM - 5:30 PM",
            "target_audience": "High School Students, Parents & Eastside Educators",
            "target_geography": "Issaquah, Bellevue & Lake Washington School Districts",
            "contact_info": "Chloe Green (Youth Ambassador Lead) — youth@nami-eastside.org",
            "category": "Youth & Mentorship",
            "resource_url": json.dumps([_make_txt_data_uri("NAMI_Eastside_Youth_Ambassadors_2027_Packet.txt", youth_doc_text)]),
            "extracted_text": youth_doc_text,
            "created_at": "2026-12-19 20:00:00",
        },
        {
            "item_type": "POST",
            "author_id": priya_id,
            "recipient_id": None,
            "title": "Mental Health First Aid (MHFA) Certification — Redmond Community Cohort",
            "content": (
                "Learn how to recognize early signs of mental health or substance-use challenges, offer calm initial "
                "non-clinical support, and connect a neighbor, student, or coworker to professional King County care. "
                "Participants receive a 3-year national MHFA certificate. Scholarships available for Eastside teachers, "
                "nonprofit staff, and faith/community leaders."
            ),
            "theme": "Skills & Learning",
            "post_subtype": "EVENT",
            "event_date": "2027-02-06",
            "event_time": "9:00 AM - 3:30 PM",
            "target_audience": "Eastside Residents, Teachers, Employers & Community Leaders",
            "target_geography": "NAMI Eastside Redmond Office (16305 NE 87th St, Ste 122) & Hybrid",
            "contact_info": "NAMI Eastside Training — info@nami-eastside.org | (425) 885-6264",
            "category": "Health & Wellness",
            "resource_url": "",
            "extracted_text": "",
            "created_at": "2026-12-20 09:00:00",
        },
        {
            "item_type": "POST",
            "author_id": maya_id,
            "recipient_id": None,
            "title": "Eastside Mental Health Resource Navigation Directory (2027 Clinics, Youth, Bilingual & Crisis Pathways)",
            "content": (
                "Our updated, searchable 2027 guide to free and sliding-scale mental health services across Eastern King County — "
                "covering Bellevue, Redmond, Kirkland, Issaquah, Bothell, Kenmore, and Sammamish. Includes 24/7 crisis lines "
                "(988, King County Crisis Connections 866-427-4747, Teen Link), Youth Eastside Services (YES), Sound Health, "
                "HealthPoint, Sea Mar bilingual Spanish counseling, and Friends of Youth.\n\n"
                "Tip: You can ask Smart Community Search any natural question (for example, 'Spanish clinic in Redmond' or "
                "'teen counseling Issaquah') and it searches right inside this attached directory!"
            ),
            "theme": "Wellbeing & Care",
            "post_subtype": "RESOURCE",
            "event_date": "",
            "event_time": "",
            "target_audience": "All Eastside Individuals, Caregivers, Teens & Seniors",
            "target_geography": "Bellevue, Redmond, Kirkland, Issaquah, Bothell, Kenmore & Sammamish",
            "contact_info": "NAMI Eastside Resource Specialists — info@nami-eastside.org | (425) 885-6264",
            "category": "Health & Wellness",
            "resource_url": json.dumps([_make_txt_data_uri("NAMI_Eastside_Resource_Navigation_Directory_2027.txt", nav_guide_text)]),
            "extracted_text": nav_guide_text,
            "created_at": "2026-12-20 11:30:00",
        },
    ]

    for p in nami_posts:
        existing = cur.execute(
            "SELECT id FROM feed_items WHERE item_type = 'POST' AND title = ?",
            (p["title"],),
        ).fetchone()
        if existing:
            item_id = int(existing["id"])
            cur.execute(
                """
                UPDATE feed_items
                SET content=?, theme=?, post_subtype=?, event_date=?, event_time=?,
                    target_audience=?, target_geography=?, contact_info=?, category=?,
                    resource_url=?, extracted_text=?
                WHERE id=?
                """,
                (
                    p["content"], p["theme"], p["post_subtype"], p["event_date"], p["event_time"],
                    p["target_audience"], p["target_geography"], p["contact_info"], p["category"],
                    p["resource_url"], p["extracted_text"], item_id,
                ),
            )
        else:
            cur.execute(
                """
                INSERT INTO feed_items (
                    item_type, author_id, recipient_id, title, content, theme, resource_url,
                    post_subtype, event_date, event_time, created_at, extracted_text,
                    target_audience, target_geography, contact_info, category
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    p["item_type"], p["author_id"], p["recipient_id"], p["title"], p["content"],
                    p["theme"], p["resource_url"], p["post_subtype"], p["event_date"], p["event_time"],
                    p["created_at"], p["extracted_text"], p["target_audience"], p["target_geography"],
                    p["contact_info"], p["category"],
                ),
            )
            item_id = int(cur.lastrowid)
        cur.execute("INSERT OR IGNORE INTO item_groups (item_id, group_id) VALUES (?, ?)", (item_id, nami_gid))
        for reactor_uid, emoji in p.get("reactions", []):
            cur.execute(
                "INSERT OR IGNORE INTO reactions (item_id, user_id, emoji) VALUES (?, ?, ?)",
                (item_id, reactor_uid, emoji),
            )

    # 4. Public Kudos inside NAMI Eastside (demonstrating volunteer recognition & retention)
    nami_kudos = [
        (
            elena_id,
            rosa_id,
            "Huge gratitude to @Rosa_Delgado for launching our monthly NAMI En Español family support nights in Redmond! "
            "Fourteen bilingual families joined last session and left with warm community connections and clear local clinic pathways. "
            "Your compassion and leadership mean the world to Eastside families.",
            "Wellbeing & Care",
            "2026-12-19 19:45:00",
        ),
        (
            maya_id,
            chloe_id,
            "Shoutout to @Chloe_Green and the NAMI Eastside Youth Ambassador Team for leading two inspiring Ending the Silence "
            "assemblies for 300+ Bellevue and Issaquah students this month! Thank you for making it easier for teens to ask for help.",
            "Inspiring Stories",
            "2026-12-20 10:15:00",
        ),
    ]
    for auth_id, rec_id, body, theme, ts in nami_kudos:
        existing_k = cur.execute(
            "SELECT id FROM feed_items WHERE item_type = 'KUDOS' AND author_id = ? AND recipient_id = ? AND content = ?",
            (auth_id, rec_id, body),
        ).fetchone()
        if existing_k:
            kid = int(existing_k["id"])
        else:
            cur.execute(
                """
                INSERT INTO feed_items (item_type, author_id, recipient_id, title, content, theme, post_subtype, created_at)
                VALUES ('KUDOS', ?, ?, NULL, ?, ?, 'GENERAL', ?)
                """,
                (auth_id, rec_id, body, theme, ts),
            )
            kid = int(cur.lastrowid)
        cur.execute("INSERT OR IGNORE INTO item_groups (item_id, group_id) VALUES (?, ?)", (kid, nami_gid))
        for reactor_uid, emoji in ((maya_id, "❤️"), (elena_id, "👏"), (samir_id, "🌟"), (arthur_id, "🤗")):
            cur.execute(
                "INSERT OR IGNORE INTO reactions (item_id, user_id, emoji) VALUES (?, ?, ?)",
                (kid, reactor_uid, emoji),
            )

    # 5. Curated Space Resources (`group_resources`) for NAMI Eastside Resources Tab
    curated_res = [
        (
            "Register: 2027 NAMI Eastside Annual Member Meeting (Jan 30, Together Center Redmond)",
            "https://namieastside.app.neoncrm.com/nx/portal/neonevents/events?path=%2Fportal%2Fevents%2F70297",
            "LINK",
            "Community & Action",
            "2027-01-30",
            elena_id,
            "Official NeonCRM registration for the 2027 NAMI Eastside Annual Member Meeting on Saturday, Jan 30, 2027 at 10:30 AM at the Together Center in Redmond (2026 highlights, Annual Awards, 2027 priorities, snacks & coffee).",
        ),
        (
            "Nominate a Mental Health Champion — 2027 NAMI Eastside Annual Awards",
            "https://forms.gle/dgJpcWPc1ddna2Sv7",
            "LINK",
            "Community & Action",
            "2027-01-30",
            elena_id,
            "Official Google Form to nominate a mental health champion for one of NAMI Eastside's 2027 Annual Awards.",
        ),
        (
            "Register: safeTALK Suicide Prevention Class (NAMI Eastside)",
            "https://namieastside.app.neoncrm.com/nx/portal/neonevents/events?path=%2Fportal%2Fevents%2F67961",
            "LINK",
            "Wellbeing & Care",
            None,
            elena_id,
            "Official NeonCRM registration page for NAMI Eastside's upcoming safeTALK Suicide Prevention Class.",
        ),
        (
            "Workshop with Bob Krulish: \"When Your Adult Child Doesn't Believe They're Sick\" (Feb 2027)",
            "https://www.theableingmovement.com/nami-eastside-february-2027",
            "LINK",
            "Wellbeing & Care",
            None,
            maya_id,
            "Information and registration for NAMI Eastside's February 2027 workshop with Bob Krulish (The Ableing Movement): When Your Adult Child Doesn't Believe They're Sick.",
        ),
        (
            "Reserve Your Seat: Annual Paint & Sip with a Purpose — \"The World Within Us\" (Feb 27, Bellevue)",
            "https://www.tickettailor.com/events/whiteflutter/2550600",
            "LINK",
            "Community & Action",
            "2027-02-27",
            maya_id,
            "TicketTailor registration for the Feb 27, 2027 Annual Paint & Sip with a Purpose benefiting NAMI Eastside at Viya Contemporary in Bellevue (in partnership with Whiteflutter, Kizkala & Viya Contemporary).",
        ),
        (
            "NAMI Eastside 2027 Resource Navigation & Clinic Directory",
            _make_txt_data_uri("NAMI_Eastside_Resource_Navigation_Directory_2027.txt", nav_guide_text),
            "FILE",
            "Wellbeing & Care",
            None,
            maya_id,
            nav_guide_text,
        ),
        (
            "NAMI En Español — Guía de Apoyo Familiar y Línea 988 (King County)",
            _make_txt_data_uri("NAMI_En_Espanol_Eastside_Guia_2027.txt", espanol_doc_text),
            "FILE",
            "Wellbeing & Care",
            "2027-01-19",
            rosa_id,
            espanol_doc_text,
        ),
        (
            "NAMI Family-to-Family Winter 2027 Syllabus (Bellevue / Hybrid)",
            _make_txt_data_uri("NAMI_Eastside_Family_to_Family_Winter2027_Syllabus.txt", f2f_doc_text),
            "FILE",
            "Wellbeing & Care",
            "2027-01-14",
            elena_id,
            f2f_doc_text,
        ),
        (
            "Youth Ambassador Team & NAMI Ending the Silence Info Packet",
            _make_txt_data_uri("NAMI_Eastside_Youth_Ambassadors_2027_Packet.txt", youth_doc_text),
            "FILE",
            "Community & Action",
            "2027-01-28",
            chloe_id,
            youth_doc_text,
        ),
    ]
    for title, url, rtype, theme, ev_date, added_by, ex_txt in curated_res:
        exists_r = cur.execute(
            "SELECT id FROM group_resources WHERE group_id = ? AND title = ?",
            (nami_gid, title),
        ).fetchone()
        if not exists_r:
            cur.execute(
                """
                INSERT INTO group_resources (group_id, title, url, resource_type, theme, event_date, added_by, extracted_text)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (nami_gid, title, url, rtype, theme, ev_date, added_by, ex_txt),
            )

    # 6. Realistic NAMI Eastside Space Chat Board Messages
    chat_msgs = [
        (
            elena_id,
            "📢 Happy New Year, NAMI Eastside! Mark your calendars for our 2027 Annual Member Meeting on Sat, Jan 30 at 10:30 AM at the Together Center in Redmond — register in the Events tab and nominate a mental health champion for our Annual Awards! We also posted registration links for safeTALK Suicide Prevention, Bob Krulish's Feb workshop, the 2027 Youth Mental Health Conference, and our Feb 27 Paint & Sip fundraiser at Viya Contemporary in Bellevue.",
            "2026-12-31 16:45:00",
            1,
        ),
        (
            elena_id,
            "Welcome to our NAMI Eastside Space! Our Winter 2027 Family-to-Family (Bellevue/Zoom) and Peer-to-Peer (Kirkland) classes are now posted in the Events tab. Feel free to share with Eastside neighbors!",
            "2026-12-18 18:10:00",
            1,
        ),
        (
            rosa_id,
            "¡Hola comunidad! Uploaded the updated NAMI En Español 2027 family guide to Resources with Sea Mar, HealthPoint Redmond, and 988 en español details. Ping @Rosa_Delgado if any bilingual family wants a warm welcome before Jan 19!",
            "2026-12-19 16:25:00",
            0,
        ),
        (
            chloe_id,
            "Our Youth Ambassador Team is looking for 2 parent volunteers to help with check-in at the Issaquah Ending the Silence workshop on Jan 28 — check the Volunteers directory or reply here if you can lend a hand!",
            "2026-12-19 20:30:00",
            0,
        ),
        (
            samir_id,
            "Happy to help with AV/Zoom hybrid setup for both the Bellevue Family-to-Family kickoff and the Redmond MHFA cohort! @Elena_Wellness just let me know when you want to test the room mic.",
            "2026-12-20 11:05:00",
            0,
        ),
    ]
    for uid, msg, ts, is_bc in chat_msgs:
        exists_m = cur.execute(
            "SELECT id FROM group_messages WHERE group_id = ? AND user_id = ? AND message = ?",
            (nami_gid, uid, msg),
        ).fetchone()
        if not exists_m:
            cur.execute(
                """
                INSERT INTO group_messages (group_id, user_id, message, created_at, is_broadcast)
                VALUES (?, ?, ?, ?, ?)
                """,
                (nami_gid, uid, msg, ts, is_bc),
            )

    # 7. Enrich Volunteers Directory with realistic NAMI Eastside volunteers
    eastside_volunteers = [
        (
            elena_id,
            "NAMI Eastside Peer Support Facilitator & Caregiver Listener",
            json.dumps(["Wellness Listening", "Community Events"]),
            "Trained NAMI Family-to-Family & Peer-to-Peer volunteer facilitator. Happy to welcome first-time attendees, share grounding tools, and help Eastside caregivers find free support groups.",
            "Weekday evenings & Saturday mornings",
            "Bellevue, Redmond, Kirkland & Virtual",
            1,
            1,
            "Best reached via Connect request; happy to do a 15-min intro call before your first group.",
        ),
        (
            rosa_id,
            "Bilingual Spanish/English Family Navigator (NAMI En Español)",
            json.dumps(["Language & Translation", "Wellness Listening", "Community Events"]),
            "Bilingual Spanish/English volunteer helping Eastside families navigate NAMI En Español support groups, sliding-scale clinics (Sea Mar, HealthPoint), and school counseling resources.",
            "Tuesday & Thursday evenings + Saturdays",
            "Redmond, Bellevue, Bothell & Remote",
            1,
            1,
            "Hablo Español & English — message me through GoodDeeds Connect anytime!",
        ),
        (
            chloe_id,
            "Youth Ambassador Lead & Teen Mental Wellness Peer Mentor",
            json.dumps(["Youth & Sports", "Wellness Listening", "Tutoring & Career"]),
            "NAMI Eastside Youth Ambassador coordinating Ending the Silence school assemblies, student mental-wellness clubs, and service-hour onboarding for Eastside teens.",
            "After school (3:30-6 PM) & weekends",
            "Issaquah, Sammamish, Bellevue & Virtual",
            1,
            1,
            "Great for high school students, counselors, or parents wanting to bring NAMI to their school.",
        ),
        (
            priya_id,
            "Community Health, Sliding-Scale Clinic & MHFA Volunteer Instructor",
            json.dumps(["Wellness Listening", "Senior & Rides", "Community Events"]),
            "Physician volunteer supporting NAMI Eastside Mental Health First Aid workshops, Apple Health / Healthplanfinder navigation, and preventive wellness fairs for seniors & caregivers.",
            "Weekends & Wednesday evenings",
            "Bellevue, Kirkland, Redmond & Remote",
            1,
            1,
            "Informational navigation & workshop guidance (non-clinical).",
        ),
        (
            samir_id,
            "Eastside Outreach, Gala Logistics & Nonprofit Zoom/AV Helper",
            json.dumps(["Community Events", "Tech Support"]),
            "Volunteer supporting NAMI Eastside tabling events, hybrid Zoom/AV setup for classes, and community outreach across Sammamish, Issaquah, and Redmond.",
            "Flexible weeknights & weekends",
            "Sammamish, Issaquah, Redmond & Remote",
            1,
            1,
            "Ping me for hybrid workshop tech setup or community fair tabling!",
        ),
    ]
    for uid, headline, cats, skills, avail, loc, rem_ok, inp_ok, note in eastside_volunteers:
        cur.execute(
            """
            INSERT INTO volunteer_profiles (
                user_id, is_active, headline, help_categories, skills_summary,
                availability, location_area, remote_ok, in_person_ok, preferred_contact_note, updated_at
            )
            VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(user_id) DO UPDATE SET
                is_active = 1,
                headline = excluded.headline,
                help_categories = excluded.help_categories,
                skills_summary = excluded.skills_summary,
                availability = excluded.availability,
                location_area = excluded.location_area,
                remote_ok = excluded.remote_ok,
                in_person_ok = excluded.in_person_ok,
                preferred_contact_note = excluded.preferred_contact_note,
                updated_at = CURRENT_TIMESTAMP
            """,
            (uid, headline, cats, skills, avail, loc, rem_ok, inp_ok, note),
        )

    # Add 2 realistic sample volunteer connections so My Requests & Analytics look alive
    sample_conns = [
        (
            rosa_id,
            maya_id,
            "Language & Translation",
            "Hi Rosa! A family in Redmond asked for bilingual details about the Jan 19 NAMI En Español support night — could we connect them with your flyer?",
            "Reply here or email via GoodDeeds relay",
            "ACCEPTED",
        ),
        (
            chloe_id,
            arthur_id,
            "Community Events",
            "Hi Chloe — I'd love to volunteer as a greeter at the Jan 28 Issaquah Ending the Silence evening workshop!",
            "Morning phone call or GoodDeeds message",
            "PENDING",
        ),
    ]
    for vol_uid, req_uid, hcat, msg, pref, st in sample_conns:
        exists_c = cur.execute(
            "SELECT id FROM volunteer_connections WHERE volunteer_user_id = ? AND requester_user_id = ? AND message = ?",
            (vol_uid, req_uid, msg),
        ).fetchone()
        if not exists_c:
            cur.execute(
                """
                INSERT INTO volunteer_connections (volunteer_user_id, requester_user_id, help_category, message, preferred_reply, status)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (vol_uid, req_uid, hcat, msg, pref, st),
            )

    # 8. Seed realistic 7-day 1st-party analytics demo activity (only if < 10 rows exist)
    existing_analytics = cur.execute("SELECT COUNT(*) AS cnt FROM analytics_events").fetchone()["cnt"]
    if existing_analytics < 10:
        now_utc = datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)
        demo_events = [
            # (days_ago, hours_ago, event_type, route, visitor_hash, user_id, referrer_domain, device_type, meta)
            (6, 5, "page_view", "/", "v_day6_a1b2c3d4", None, "nami-eastside.org", "desktop", {}),
            (6, 4, "page_view", f"/group/{nami_gid}", "v_day6_a1b2c3d4", elena_id, "nami-eastside.org", "desktop", {"group_id": nami_gid}),
            (6, 3, "post_created", "/create-post", "v_day6_a1b2c3d4", elena_id, "direct", "desktop", {"group_id": nami_gid, "subtype": "EVENT"}),
            (5, 6, "page_view", f"/group/{nami_gid}", "v_day5_b2c3d4e5", None, "kingcounty.gov", "mobile", {"group_id": nami_gid}),
            (5, 5, "page_view", "/volunteers", "v_day5_b2c3d4e5", None, "kingcounty.gov", "mobile", {}),
            (5, 4, "chat_search", "/feed", "v_day5_c3d4e5f6", arthur_id, "direct", "desktop", {"query_len": 28, "match_count": 4}),
            (4, 7, "page_view", f"/group/{nami_gid}", "v_day4_d4e5f6a1", rosa_id, "nami-eastside.org", "mobile", {"group_id": nami_gid}),
            (4, 6, "attachment_opened", f"/group/{nami_gid}", "v_day4_d4e5f6a1", rosa_id, "direct", "mobile", {"group_id": nami_gid}),
            (4, 5, "kudos_created", "/give-kudos", "v_day4_e5f6a1b2", elena_id, "direct", "desktop", {"group_id": nami_gid}),
            (3, 8, "page_view", "/feed", "v_day3_f6a1b2c3", chloe_id, "direct", "mobile", {}),
            (3, 7, "page_view", "/volunteers", "v_day3_a7b8c9d0", maya_id, "nami-eastside.org", "desktop", {}),
            (3, 6, "volunteer_connect_sent", "/volunteers", "v_day3_a7b8c9d0", maya_id, "direct", "desktop", {"category": "Language & Translation"}),
            (3, 4, "space_chat_sent", f"/group/{nami_gid}", "v_day3_f6a1b2c3", chloe_id, "direct", "mobile", {"group_id": nami_gid}),
            (2, 9, "page_view", f"/group/{nami_gid}", "v_day2_11223344", None, "nami-eastside.org", "desktop", {"group_id": nami_gid}),
            (2, 8, "page_view", f"/group/{nami_gid}", "v_day2_55667788", samir_id, "bellevuewa.gov", "desktop", {"group_id": nami_gid}),
            (2, 7, "chat_search", "/feed", "v_day2_55667788", samir_id, "direct", "desktop", {"query_len": 34, "match_count": 5}),
            (2, 6, "signup", "/signup", "v_day2_99aabbcc", chloe_id, "nami-eastside.org", "mobile", {}),
            (1, 10, "page_view", "/", "v_day1_aa11bb22", None, "nami-eastside.org", "mobile", {}),
            (1, 9, "page_view", f"/group/{nami_gid}", "v_day1_aa11bb22", None, "nami-eastside.org", "mobile", {"group_id": nami_gid}),
            (1, 8, "page_view", "/volunteers", "v_day1_cc33dd44", priya_id, "direct", "desktop", {}),
            (1, 7, "volunteer_profile_saved", "/volunteers", "v_day1_cc33dd44", priya_id, "direct", "desktop", {}),
            (1, 6, "attachment_opened", f"/group/{nami_gid}", "v_day1_ee55ff66", arthur_id, "kingcounty.gov", "tablet", {"group_id": nami_gid}),
            (1, 5, "kudos_created", "/give-kudos", "v_day1_1234abcd", maya_id, "direct", "desktop", {"group_id": nami_gid}),
            (0, 4, "page_view", f"/group/{nami_gid}", "v_day0_ab12cd34", maya_id, "nami-eastside.org", "desktop", {"group_id": nami_gid}),
            (0, 3, "page_view", "/volunteers", "v_day0_ef56ab78", elena_id, "direct", "mobile", {}),
            (0, 2, "chat_search", "/feed", "v_day0_ab12cd34", maya_id, "direct", "desktop", {"query_len": 25, "match_count": 6}),
            (0, 1, "volunteer_connect_sent", "/volunteers", "v_day0_9012ef34", arthur_id, "direct", "desktop", {"category": "Community Events"}),
        ]
        for d_ago, h_ago, et, rt, vh, uid, ref, dev, meta in demo_events:
            ts = (now_utc - datetime.timedelta(days=d_ago, hours=h_ago)).strftime("%Y-%m-%d %H:%M:%S")
            cur.execute(
                """
                INSERT INTO analytics_events (event_type, route, visitor_hash, user_id, referrer_domain, device_type, metadata_json, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (et, rt, vh, uid, ref, dev, json.dumps(meta), ts),
            )

    # 9. Ensure realistic NAMI Eastside & community Service Hours are seeded
    seed_demo_service_hours(cur)

    conn.commit()
    conn.close()
    print(f"✅ Seeded polished NAMI Eastside demo Space (group_id={nami_gid}) in {DB_PATH}")


if __name__ == "__main__":
    seed_nami_eastside()
