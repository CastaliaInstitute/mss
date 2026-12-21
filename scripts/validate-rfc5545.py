#!/usr/bin/env python3
from datetime import date, datetime, timezone, timedelta
from pathlib import Path

from icalendar import Calendar
import recurring_ical_events

ICS_PATH = Path(__file__).resolve().parents[1] / "dist" / "MSS.ics"
calendar = Calendar.from_ical(ICS_PATH.read_bytes())
vevents = [component for component in calendar.walk() if component.name == "VEVENT"]
if not vevents:
    raise SystemExit("External RFC parser found no VEVENTs")

uids = []
for event in vevents:
    uid = str(event.get("UID", "")).strip()
    if not uid:
        raise SystemExit(f"VEVENT missing UID: {event.get('SUMMARY', '(untitled)')}")
    uids.append(uid)
if len(uids) != len(set(uids)):
    raise SystemExit("External RFC parser found duplicate UIDs")

expanded = recurring_ical_events.of(calendar).between(
    datetime(2026, 1, 1, tzinfo=timezone.utc),
    datetime(2036, 1, 1, tzinfo=timezone.utc),
)

def start_day(component):
    value = component.decoded("DTSTART")
    return value.date() if isinstance(value, datetime) else value

occurrences = {(str(event.get("SUMMARY", "")), start_day(event)) for event in expanded}

expected = {
    ("National Lampoon’s Christmas Vacation", date(2026, 11, 27)),
    ("National Lampoon’s Christmas Vacation", date(2029, 11, 23)),
    ("National Lampoon’s Christmas Vacation", date(2030, 11, 29)),
    ("Hobbit Day", date(2026, 11, 27)),
    ("Hobbit Day", date(2035, 11, 27)),
    ("Ice Skating at Acacia Park", date(2026, 11, 13)),
    ("Ice Skating at Acacia Park", date(2027, 11, 12)),
    ("Ice Skating at Acacia Park", date(2033, 11, 18)),
    ("Ramayana in IMAX — Diwali Outing", date(2026, 11, 8)),
    ("Moscow Ballet’s Great Russian Nutcracker", date(2026, 11, 29)),
    ("A Colorado Nutcracker — Matinee", date(2026, 12, 23)),
    ("Cowboy Christmas Jubilee", date(2026, 12, 18)),
    ("Santa’s Workshop — Sinterklaas Arrival Outing", date(2026, 11, 14)),
    ("Santa’s Workshop — Sinterklaas Arrival Outing", date(2028, 11, 18)),
    ("Santa’s Workshop — Sinterklaas Arrival Outing", date(2033, 11, 12)),
    ("Brown Palace Champagne Cascade", date(2026, 11, 22)),
    ("Brown Palace Champagne Cascade", date(2029, 11, 18)),
    ("Brown Palace Champagne Cascade", date(2030, 11, 24)),
    ("Holika Dahan", date(2026, 3, 3)),
    ("Holika Dahan", date(2027, 3, 22)),
    ("Diwali (Deepavali)", date(2026, 11, 8)),
    ("Diwali (Deepavali)", date(2035, 10, 30)),
    ("Holi (Festival of Colors)", date(2027, 3, 22)),
    ("Holi (Festival of Colors)", date(2035, 3, 24)),
    ("New Year's Day", date(2035, 1, 1)),
    ("Lunar New Year (Chunjie)", date(2035, 2, 8)),
    ("Losar (Tibetan New Year)", date(2035, 2, 9)),
    ("Spring Equinox (Ostara)", date(2035, 3, 20)),
    ("Nowruz", date(2035, 3, 20)),
    ("Passover", date(2035, 4, 24)),
    ("Buddhist Ghost Festival (Ullambana)", date(2035, 8, 18)),
    ("Burn Night", date(2035, 9, 1)),
    ("Glen Eyrie Madrigal Tickets Go On Sale", date(2035, 9, 4)),
    ("Autumn Equinox (Mabon)", date(2035, 9, 22)),
    ("Rosh Hashanah (Jewish New Year)", date(2035, 10, 4)),
    ("Yom Kippur (Day of Atonement)", date(2035, 10, 13)),
    ("Navaratri Day 1 — Shailaputri", date(2035, 10, 2)),
    ("Navaratri Day 2 — Brahmacharini", date(2035, 10, 3)),
    ("Navaratri Day 3 — Chandraghanta", date(2035, 10, 4)),
    ("Navaratri Day 4 — Kushmanda", date(2035, 10, 5)),
    ("Navaratri Day 5 — Skandamata", date(2035, 10, 6)),
    ("Navaratri Day 6 — Katyayani", date(2035, 10, 7)),
    ("Indigenous Peoples’ Day", date(2035, 10, 8)),
    ("Navaratri Day 7 — Kalaratri", date(2035, 10, 8)),
    ("Navaratri Day 8 — Mahagauri", date(2035, 10, 9)),
    ("Navaratri Day 9 — Siddhidatri", date(2035, 10, 10)),
    ("Dussehra / Vijayadashami", date(2035, 10, 11)),
    ("Thanksgiving Day (United States)", date(2035, 11, 22)),
    ("Sinterklaas Arrival (Intocht)", date(2035, 11, 17)),
    ("Palm Sunday", date(2035, 3, 18)),
    ("Maundy Thursday", date(2035, 3, 22)),
    ("Good Friday", date(2035, 3, 23)),
    ("First Sunday of Advent", date(2035, 12, 2)),
    ("Second Sunday of Advent", date(2035, 12, 9)),
    ("Gita Jayanti (गीता जयंती)", date(2035, 12, 11)),
    ("Gaudete Sunday", date(2035, 12, 16)),
    ("Fourth Sunday of Advent", date(2035, 12, 23)),
    ("Palmer Lake Yule Log Hunt", date(2035, 12, 16)),
    ("Yalda Night", date(2035, 12, 20)),
    ("Winter Solstice (Yule)", date(2035, 12, 21)),
    ("Hanukkah (Festival of Lights)", date(2035, 12, 26)),
}
missing = sorted(expected - occurrences, key=lambda item: (item[1], item[0]))
if missing:
    details = ", ".join(f"{summary}={day.isoformat()}" for summary, day in missing)
    raise SystemExit(f"10-year recurrence expansion is missing expected occurrences: {details}")

# Guard known source defects, naive annualization, and UTC-date leakage that
# authoritative calendar/astronomy data corrects. Hindu events use pinned Drik
# Panchang Ujjain dates rather than repeating their 2025/2026 Gregorian seeds.
forbidden = {
    ("Lunar New Year (Chunjie)", date(2026, 1, 29)),
    ("Losar (Tibetan New Year)", date(2026, 1, 29)),
    ("Losar (Tibetan New Year)", date(2035, 2, 8)),
    ("Buddhist Ghost Festival (Ullambana)", date(2026, 8, 28)),
    ("Passover", date(2035, 4, 2)),
    ("Rosh Hashanah (Jewish New Year)", date(2035, 9, 23)),
    ("Yom Kippur (Day of Atonement)", date(2035, 10, 2)),
    ("Hanukkah (Festival of Lights)", date(2035, 12, 15)),
    ("Spring Equinox (Ostara)", date(2028, 3, 20)),
    ("Autumn Equinox (Mabon)", date(2026, 9, 23)),
    ("Winter Solstice (Yule)", date(2027, 12, 22)),
    ("Nowruz", date(2035, 3, 21)),
    ("Yalda Night", date(2035, 12, 21)),
    ("Navaratri Day 1 — Shailaputri", date(2035, 10, 11)),
    ("Dussehra / Vijayadashami", date(2035, 10, 20)),
    ("Gita Jayanti (गीता जयंती)", date(2035, 12, 6)),
}
incorrect = sorted(forbidden & occurrences, key=lambda item: (item[1], item[0]))
if incorrect:
    details = ", ".join(f"{summary}={day.isoformat()}" for summary, day in incorrect)
    raise SystemExit(f"Authoritative movable-calendar migration retained incorrect dates: {details}")

for summary in ["800th Anniversary Transitus of St. Francis", "Broadmoor Brunch"]:
    future = sorted(day for title, day in occurrences if title == summary and day.year >= 2027)
    if future:
        raise SystemExit(f"{summary} was incorrectly expanded into future years: {future[:3]}")

print(
    f"External RFC 5545 validation passed: {len(vevents)} VEVENTs parsed; "
    f"{len(expanded)} occurrences expanded across 2026-2035."
)

# The family outing must stay on Sinterklaas Arrival day in every expanded year.
arrival_days = {day for title, day in occurrences if title == "Sinterklaas Arrival (Intocht)"}
outing_days = {day for title, day in occurrences if title == "Santa’s Workshop — Sinterklaas Arrival Outing"}
if outing_days != arrival_days:
    raise SystemExit("Santa’s Workshop outing no longer matches Sinterklaas Arrival dates")

# The tentative ticketed outing has a specific local evening time, not a yearly rule.
jubilee = [e for e in vevents if str(e.get("SUMMARY")) == "Cowboy Christmas Jubilee"]
if len(jubilee) != 1:
    raise SystemExit("Expected exactly one Cowboy Christmas Jubilee")
jubilee = jubilee[0]
if str(jubilee.get("STATUS")) != "TENTATIVE" or jubilee.get("RRULE") or jubilee.get("RDATE"):
    raise SystemExit("Jubilee must remain a tentative one-off outing")
if jubilee.decoded("DTSTART").isoformat() != "2026-12-18T18:30:00-07:00" or jubilee.decoded("DTEND").isoformat() != "2026-12-18T20:30:00-07:00":
    raise SystemExit("Jubilee time must be 6:30–8:30 p.m. MST")

nutcracker = [e for e in vevents if str(e.get("SUMMARY")) == "A Colorado Nutcracker — Matinee"]
if len(nutcracker) != 1:
    raise SystemExit("Expected exactly one Nutcracker matinee")
nutcracker = nutcracker[0]
if nutcracker.decoded("DTSTART").isoformat() != "2026-12-23T14:00:00-07:00" or nutcracker.get("RRULE") or nutcracker.get("RDATE"):
    raise SystemExit("Nutcracker must be the one-off December 23, 2026, 2 p.m. MST matinee")

moscow = [e for e in vevents if str(e.get("SUMMARY")) == "Moscow Ballet’s Great Russian Nutcracker"]
if len(moscow) != 1:
    raise SystemExit("Expected exactly one Denver Nutcracker outing")
moscow = moscow[0]
if moscow.decoded("DTSTART").isoformat() != "2026-11-29T15:00:00-07:00" or str(moscow.get("STATUS")) != "TENTATIVE" or moscow.get("RRULE") or moscow.get("RDATE"):
    raise SystemExit("Denver Nutcracker must be tentative November 29, 2026, 3 p.m. MST")

# Family skating falls strictly after November 11, on that next Friday.
for title, day in occurrences:
    if title == "Ice Skating at Acacia Park" and not (day.month == 11 and 12 <= day.day <= 18 and day.weekday() == 4):
        raise SystemExit("Acacia Park skating must be the first Friday after Martinmas")

# The family's film day repeats on the anniversary of the 1977 telecast.
hobbit = [e for e in vevents if str(e.get("SUMMARY")) == "Hobbit Day"]
if len(hobbit) != 1 or hobbit[0].decoded("DTSTART") != date(2026, 11, 27):
    raise SystemExit("Expected one annual Hobbit Day beginning November 27, 2026")
if "Rankin" not in str(hobbit[0].get("DESCRIPTION")):
    raise SystemExit("Hobbit Day must feature the Rankin/Bass adaptation")

# Follow Thanksgiving, including years when the following Friday is not November's last.
thanksgiving_days = {day for title, day in occurrences if title == "Thanksgiving Day (United States)"}
vacation_days = {day for title, day in occurrences if title == "National Lampoon’s Christmas Vacation"}
if not vacation_days or any(day - timedelta(days=1) not in thanksgiving_days for day in vacation_days):
    raise SystemExit("Christmas Vacation must be the day immediately after Thanksgiving")
vacation = [e for e in vevents if str(e.get("SUMMARY")) == "National Lampoon’s Christmas Vacation"]
if len(vacation) != 1 or str(vacation[0].get("URL")) != "https://watch.plex.tv/movie/christmas-vacation":
    raise SystemExit("Christmas Vacation must have one recurring entry linked to Plex")

# Wayeb follows the uncorrected Haab’ cycle, including leap-year drift.
wayeb = next(event for event in vevents if str(event.get("SUMMARY")) == "Wayeb")
assert wayeb.decoded("DTEND") - wayeb.decoded("DTSTART") == timedelta(days=5)
assert not wayeb.get("RRULE")
for day in (date(2026, 3, 25), date(2027, 3, 25), date(2028, 3, 24), date(2035, 3, 23)):
    assert ("Wayeb", day) in occurrences, f"Wayeb missing: {day}"
for event in expanded:
    if str(event.get("SUMMARY")) == "Wayeb":
        start = start_day(event)
        assert (263 + (start - date(2012, 12, 21)).days) % 365 == 360
        assert event.decoded("DTEND") - event.decoded("DTSTART") == timedelta(days=5)

# Las SanSe 2027 uses its specific festival dates, with no guessed recurrence.
sanse_title = "Las SanSe — Fiestas de la Calle San Sebastián"
sanse = next(event for event in vevents if str(event.get("SUMMARY")) == sanse_title)
assert str(sanse.get("STATUS")) == "CONFIRMED"
assert sanse.decoded("DTSTART") == date(2027, 1, 21)
assert sanse.decoded("DTEND") == date(2027, 1, 25)
assert not sanse.get("RRULE") and not sanse.get("RDATE")
assert {day for title, day in occurrences if title == sanse_title} == {date(2027, 1, 21)}

# Our Dondoyaki bonfire follows the last day of Las SanSe, not January 15.
bonfire = next(event for event in vevents if str(event.get("SUMMARY")) == "Dondoyaki Bonfire")
assert bonfire.decoded("DTSTART") == sanse.decoded("DTEND") == date(2027, 1, 25)
assert bonfire.decoded("DTEND") == date(2027, 1, 26)
assert str(bonfire.get("UID")) == "dondoyaki-bonfire@maybesomethingseasonal.com"
assert not bonfire.get("RRULE") and not bonfire.get("RDATE")
assert {day for title, day in occurrences if title == "Dondoyaki Bonfire"} == {date(2027, 1, 25)}
