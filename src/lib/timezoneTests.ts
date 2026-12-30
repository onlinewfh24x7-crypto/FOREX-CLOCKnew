import { TestCaseResult } from '../types/forex';
import {
  DEFAULT_SESSIONS,
  computeOverlapsFromIntervals,
  formatTimeInZone,
  getDayBoundariesForOverlapDate,
  getLocalParts,
  getMarketSummary,
  getSessionIntervalsInWindow,
  getSessionStatus,
  getTimeZoneOffsetMinutes,
  getUpcomingDstTransitions,
  localToUtcMs,
} from './timezone';

function getDayOverlapSummary(
  year: number,
  month: number,
  day: number,
  displayTz: string,
  overlapId: 'sydney_tokyo' | 'tokyo_london' | 'london_newyork'
) {
  const win = getDayBoundariesForOverlapDate(year, month, day, displayTz);
  const intervals = getSessionIntervalsInWindow(DEFAULT_SESSIONS, win.windowStartUtc, win.windowEndUtc);
  const overlaps = computeOverlapsFromIntervals(intervals);
  return overlaps.find((o) => o.id === overlapId) ?? null;
}

/**
 * Runs deterministic verification checks across ALL 2026 DST transition weeks
 * (US, UK, and Australia changing on different dates), non-DST periods,
 * cross-DST countdown durations, 23h/25h days, weekend boundaries, and edge cases.
 */
export function runTimezoneTestSuite(): TestCaseResult[] {
  const results: TestCaseResult[] = [];

  // 1. Standard Winter / Southern Summer (Jan 15, 2026): EST(-5), GMT(0), AEDT(+11), JST(+9), IST(+5:30)
  {
    const ov = getDayOverlapSummary(2026, 1, 15, 'Asia/Kolkata', 'london_newyork');
    const startIst = ov ? formatTimeInZone(ov.startUtc, 'Asia/Kolkata', '24h') : 'N/A';
    const endIst = ov ? formatTimeInZone(ov.endUtc, 'Asia/Kolkata', '24h') : 'N/A';
    const actual = `${startIst}–${endIst} IST (${ov?.durationMinutes ?? 0}m)`;
    results.push({
      id: 'winter-ldn-ny-ist',
      name: 'Non-DST Winter: London–NY Overlap (Jan 15, 2026)',
      category: 'DST',
      passed: startIst === '18:30' && endIst === '22:30' && ov?.durationMinutes === 240,
      expected: '18:30–22:30 IST (240m)',
      actual,
      note: 'London GMT (UTC+0) & New York EST (UTC-5) — 5h offset, 4h overlap.',
    });
  }

  // 2. US Spring Forward ONLY week (Mar 16, 2026): US EDT(-4), UK still GMT(0), AU AEDT(+11)
  {
    const ov = getDayOverlapSummary(2026, 3, 16, 'Asia/Kolkata', 'london_newyork');
    const startIst = ov ? formatTimeInZone(ov.startUtc, 'Asia/Kolkata', '24h') : 'N/A';
    const endIst = ov ? formatTimeInZone(ov.endUtc, 'Asia/Kolkata', '24h') : 'N/A';
    const actual = `${startIst}–${endIst} IST (${ov?.durationMinutes ?? 0}m)`;
    results.push({
      id: 'us-only-spring-dst',
      name: 'US-Only Spring DST Week: London–NY (Mar 16, 2026)',
      category: 'DST',
      passed: startIst === '17:30' && endIst === '22:30' && ov?.durationMinutes === 300,
      expected: '17:30–22:30 IST (300m)',
      actual,
      note: 'US sprang forward Mar 8 while UK waits until Mar 29 — overlap widens to 5h.',
    });
  }

  // 3. UK Spring Forward week (Mar 31, 2026): US EDT(-4), UK now BST(+1), AU STILL AEDT(+11)
  {
    const ldnNy = getDayOverlapSummary(2026, 3, 31, 'Asia/Kolkata', 'london_newyork');
    const tyoLdn = getDayOverlapSummary(2026, 3, 31, 'Asia/Kolkata', 'tokyo_london');
    const ldnNyActual = ldnNy
      ? `${formatTimeInZone(ldnNy.startUtc, 'Asia/Kolkata', '24h')}–${formatTimeInZone(ldnNy.endUtc, 'Asia/Kolkata', '24h')} (${ldnNy.durationMinutes}m)`
      : 'N/A';
    const tyoLdnActual = tyoLdn
      ? `${formatTimeInZone(tyoLdn.startUtc, 'Asia/Kolkata', '24h')}–${formatTimeInZone(tyoLdn.endUtc, 'Asia/Kolkata', '24h')} (${tyoLdn.durationMinutes}m)`
      : 'N/A';
    results.push({
      id: 'uk-spring-dst-week',
      name: 'UK Spring DST Week (Mar 31, 2026): Both Overlaps Shift',
      category: 'Overlap',
      passed:
        ldnNy?.durationMinutes === 240 &&
        formatTimeInZone(ldnNy.startUtc, 'Asia/Kolkata', '24h') === '17:30' &&
        tyoLdn?.durationMinutes === 120 &&
        formatTimeInZone(tyoLdn.startUtc, 'Asia/Kolkata', '24h') === '12:30',
      expected: 'LDN–NY 17:30–21:30 (240m) · TYO–LDN 12:30–14:30 (120m)',
      actual: `LDN–NY ${ldnNyActual} · TYO–LDN ${tyoLdnActual}`,
      note: 'After UK BST starts Mar 29, LDN–NY shrinks back to 4h while TYO–LDN doubles from 1h to 2h.',
    });
  }

  // 4. Australia Fall Back week (Apr 8, 2026): AU now AEST(+10), UK BST(+1), US EDT(-4)
  {
    const sydTyo = getDayOverlapSummary(2026, 4, 8, 'Asia/Kolkata', 'sydney_tokyo');
    const startIst = sydTyo ? formatTimeInZone(sydTyo.startUtc, 'Asia/Kolkata', '24h') : 'N/A';
    const endIst = sydTyo ? formatTimeInZone(sydTyo.endUtc, 'Asia/Kolkata', '24h') : 'N/A';
    const actual = `${startIst}–${endIst} IST (${sydTyo?.durationMinutes ?? 0}m)`;
    results.push({
      id: 'au-fallback-week',
      name: 'Australia Fall Back Week: Sydney–Tokyo (Apr 8, 2026)',
      category: 'DST',
      passed: startIst === '05:30' && endIst === '12:30' && sydTyo?.durationMinutes === 420,
      expected: '05:30–12:30 IST (420m)',
      actual,
      note: 'AU ended AEDT on Apr 5. Sydney closes 1h later (12:30 IST), widening SYD–TYO from 6h to 7h.',
    });
  }

  // 5. Standard Northern Summer / Southern Winter (Jul 15, 2026)
  {
    const ldnNy = getDayOverlapSummary(2026, 7, 15, 'Asia/Kolkata', 'london_newyork');
    const sydTyo = getDayOverlapSummary(2026, 7, 15, 'Asia/Kolkata', 'sydney_tokyo');
    const actual = `LDN–NY ${ldnNy ? formatTimeInZone(ldnNy.startUtc, 'Asia/Kolkata', '24h') + '–' + formatTimeInZone(ldnNy.endUtc, 'Asia/Kolkata', '24h') : 'N/A'} (${ldnNy?.durationMinutes ?? 0}m) · SYD–TYO ${sydTyo?.durationMinutes ?? 0}m`;
    results.push({
      id: 'summer-ldn-ny-ist',
      name: 'Non-DST Summer: LDN–NY & SYD–TYO (Jul 15, 2026)',
      category: 'DST',
      passed:
        ldnNy?.durationMinutes === 240 &&
        formatTimeInZone(ldnNy.startUtc, 'Asia/Kolkata', '24h') === '17:30' &&
        sydTyo?.durationMinutes === 420,
      expected: 'LDN–NY 17:30–21:30 (240m) · SYD–TYO 420m',
      actual,
      note: 'London BST (+1), NY EDT (-4), Sydney AEST (+10). All shifts vs Jan are automatic.',
    });
  }

  // 6. Australia Spring Forward week (Oct 7, 2026): AU back to AEDT(+11), UK still BST(+1), US still EDT(-4)
  {
    const sydTyo = getDayOverlapSummary(2026, 10, 7, 'Asia/Kolkata', 'sydney_tokyo');
    const startIst = sydTyo ? formatTimeInZone(sydTyo.startUtc, 'Asia/Kolkata', '24h') : 'N/A';
    const endIst = sydTyo ? formatTimeInZone(sydTyo.endUtc, 'Asia/Kolkata', '24h') : 'N/A';
    const actual = `${startIst}–${endIst} IST (${sydTyo?.durationMinutes ?? 0}m)`;
    results.push({
      id: 'au-spring-week',
      name: 'Australia Spring Forward Week: Sydney–Tokyo (Oct 7, 2026)',
      category: 'DST',
      passed: startIst === '05:30' && endIst === '11:30' && sydTyo?.durationMinutes === 360,
      expected: '05:30–11:30 IST (360m)',
      actual,
      note: 'AU began AEDT on Oct 4. Sydney shifts 1h earlier; SYD–TYO narrows back from 7h to 6h.',
    });
  }

  // 7. UK Fall Back ONLY week (Oct 28, 2026): UK back to GMT(0), US STILL EDT(-4), AU AEDT(+11)
  {
    const ldnNy = getDayOverlapSummary(2026, 10, 28, 'Asia/Kolkata', 'london_newyork');
    const tyoLdn = getDayOverlapSummary(2026, 10, 28, 'Asia/Kolkata', 'tokyo_london');
    const actual = `LDN–NY ${ldnNy ? formatTimeInZone(ldnNy.startUtc, 'Asia/Kolkata', '24h') + '–' + formatTimeInZone(ldnNy.endUtc, 'Asia/Kolkata', '24h') : 'N/A'} (${ldnNy?.durationMinutes ?? 0}m) · TYO–LDN ${tyoLdn?.durationMinutes ?? 0}m`;
    results.push({
      id: 'autumn-dst-gap',
      name: 'UK-Only Fall Back Week (Oct 28, 2026)',
      category: 'DST',
      passed:
        ldnNy?.durationMinutes === 300 &&
        formatTimeInZone(ldnNy.startUtc, 'Asia/Kolkata', '24h') === '17:30' &&
        tyoLdn?.durationMinutes === 60,
      expected: 'LDN–NY 17:30–22:30 (300m) · TYO–LDN 60m',
      actual,
      note: 'UK returned to GMT on Oct 25 while US stays EDT until Nov 1 — LDN–NY widens to 5h.',
    });
  }

  // 8. US Fall Back week (Nov 4, 2026): US back to EST(-5), UK GMT(0), AU AEDT(+11)
  {
    const ldnNy = getDayOverlapSummary(2026, 11, 4, 'Asia/Kolkata', 'london_newyork');
    const startIst = ldnNy ? formatTimeInZone(ldnNy.startUtc, 'Asia/Kolkata', '24h') : 'N/A';
    const endIst = ldnNy ? formatTimeInZone(ldnNy.endUtc, 'Asia/Kolkata', '24h') : 'N/A';
    const actual = `${startIst}–${endIst} IST (${ldnNy?.durationMinutes ?? 0}m)`;
    results.push({
      id: 'us-fallback-week',
      name: 'US Fall Back Week: London–NY Returns (Nov 4, 2026)',
      category: 'DST',
      passed: startIst === '18:30' && endIst === '22:30' && ldnNy?.durationMinutes === 240,
      expected: '18:30–22:30 IST (240m)',
      actual,
      note: 'After US EST resumes Nov 1, NY shifts 1h later; LDN–NY overlap returns to 4h.',
    });
  }

  // 9. Exact Weekend Countdown Across US Spring Forward (Fri 17:00 EST -> Mon 08:00 EDT = 62h, NOT 63h)
  {
    const friClose = localToUtcMs(2026, 3, 6, 17, 0, 'America/New_York');
    const st = getSessionStatus(DEFAULT_SESSIONS.newyork, friClose, '24h');
    const hours = (st.nextOpenUtc - friClose) / 3600000;
    results.push({
      id: 'countdown-us-spring',
      name: 'Countdown Across US Spring Forward Weekend',
      category: 'Countdown',
      passed: hours === 62,
      expected: '62 hours (1h lost to spring forward)',
      actual: `${hours} hours`,
      note: 'Fri Mar 6 17:00 EST → Mon Mar 9 08:00 EDT spans 62 real elapsed hours.',
    });
  }

  // 10. Exact Weekend Countdown Across US Fall Back (Fri 17:00 EDT -> Mon 08:00 EST = 64h, NOT 63h)
  {
    const friClose = localToUtcMs(2026, 10, 30, 17, 0, 'America/New_York');
    const st = getSessionStatus(DEFAULT_SESSIONS.newyork, friClose, '24h');
    const hours = (st.nextOpenUtc - friClose) / 3600000;
    results.push({
      id: 'countdown-us-fallback',
      name: 'Countdown Across US Fall Back Weekend',
      category: 'Countdown',
      passed: hours === 64,
      expected: '64 hours (1h gained from fall back)',
      actual: `${hours} hours`,
      note: 'Fri Oct 30 17:00 EDT → Mon Nov 2 08:00 EST spans 64 real elapsed hours.',
    });
  }

  // 11. Exact Weekend Countdown Across Australia Fall Back (Fri 17:00 AEDT -> Mon 08:00 AEST = 64h)
  {
    const friClose = localToUtcMs(2026, 4, 3, 17, 0, 'Australia/Sydney');
    const st = getSessionStatus(DEFAULT_SESSIONS.sydney, friClose, '24h');
    const hours = (st.nextOpenUtc - friClose) / 3600000;
    results.push({
      id: 'countdown-au-fallback',
      name: 'Countdown Across Australia Fall Back Weekend',
      category: 'Countdown',
      passed: hours === 64,
      expected: '64 hours (1h gained in Sydney)',
      actual: `${hours} hours`,
      note: 'Fri Apr 3 17:00 AEDT → Mon Apr 6 08:00 AEST spans 64 real elapsed hours.',
    });
  }

  // 12. 23-hour & 25-hour local day windows in America/New_York
  {
    const springDay = getDayBoundariesForOverlapDate(2026, 3, 8, 'America/New_York');
    const fallDay = getDayBoundariesForOverlapDate(2026, 11, 1, 'America/New_York');
    const springHrs = (springDay.windowEndUtc - springDay.windowStartUtc) / 3600000;
    const fallHrs = (fallDay.windowEndUtc - fallDay.windowStartUtc) / 3600000;
    results.push({
      id: 'day-length-23-25',
      name: 'Exact 23h Spring & 25h Fall Local Day Windows',
      category: 'Boundary',
      passed: springHrs === 23 && fallHrs === 25,
      expected: 'Mar 8: 23h · Nov 1: 25h (NY)',
      actual: `Mar 8: ${springHrs}h · Nov 1: ${fallHrs}h`,
      note: 'Display timeline axes expand/contract cleanly instead of assuming every day is 24h.',
    });
  }

  // 13. Non-existent Spring Forward & Ambiguous Fall Back wall-clock handling
  {
    const springGapUtc = localToUtcMs(2026, 3, 8, 2, 30, 'America/New_York');
    const springResolved = getLocalParts(springGapUtc, 'America/New_York');
    const fallRepeatUtc = localToUtcMs(2026, 11, 1, 1, 30, 'America/New_York');
    const fallOffset = getTimeZoneOffsetMinutes(fallRepeatUtc, 'America/New_York');
    results.push({
      id: 'gap-repeat-determinism',
      name: 'Spring Gap & Fall Repeat Wall-Clock Safety',
      category: 'Engine',
      passed: springResolved.hour === 3 && springResolved.minute === 30 && fallOffset === -240,
      expected: '02:30 gap → 03:30 EDT · 01:30 repeat → EDT (-240m)',
      actual: `02:30 → ${String(springResolved.hour).padStart(2, '0')}:${String(springResolved.minute).padStart(2, '0')} · 01:30 → ${fallOffset}m`,
      note: 'Resolves skipped & repeated DST hours deterministically without offset oscillation.',
    });
  }

  // 14. Dynamic DST Transition Discovery (finds all 6 annual changes for 2026)
  {
    const events = getUpcomingDstTransitions(DEFAULT_SESSIONS, Date.UTC(2026, 0, 1, 0, 0), 365);
    const counts = {
      sydney: events.filter((e) => e.sessionId === 'sydney').length,
      tokyo: events.filter((e) => e.sessionId === 'tokyo').length,
      london: events.filter((e) => e.sessionId === 'london').length,
      newyork: events.filter((e) => e.sessionId === 'newyork').length,
    };
    const actual = `SYD:${counts.sydney} TYO:${counts.tokyo} LDN:${counts.london} NYC:${counts.newyork} (total ${events.length})`;
    results.push({
      id: 'dynamic-dst-scan',
      name: 'Dynamic 12-Month IANA DST Transition Scanner',
      category: 'Engine',
      passed: counts.sydney === 2 && counts.tokyo === 0 && counts.london === 2 && counts.newyork === 2,
      expected: 'SYD:2 TYO:0 LDN:2 NYC:2 (total 6)',
      actual,
      note: 'Discovers clock changes straight from browser IANA timezone data for any year.',
    });
  }

  // 15. Cross-midnight Friday NY / Saturday IST + Weekend global closure
  {
    const fridayNy = localToUtcMs(2026, 1, 16, 16, 0, 'America/New_York');
    const istParts = getLocalParts(fridayNy, 'Asia/Kolkata');
    const nyOpen = getSessionStatus(DEFAULT_SESSIONS.newyork, fridayNy, '24h').isOpen;
    const satSummary = getMarketSummary(DEFAULT_SESSIONS, Date.UTC(2026, 0, 17, 12, 0), '24h');
    results.push({
      id: 'weekend-and-midnight',
      name: 'Cross-Midnight Boundary & Weekend Closure',
      category: 'Weekend',
      passed:
        istParts.dateKey === '2026-01-17' &&
        nyOpen === true &&
        satSummary.isWeekend === true &&
        satSummary.nextOpenSession.config.id === 'sydney',
      expected: 'Sat IST w/ NY OPEN · Sat UTC WEEKEND → Sydney',
      actual: `IST ${istParts.dateKey} (NY ${nyOpen ? 'OPEN' : 'CLOSED'}) · Sat ${satSummary.isWeekend ? 'WEEKEND' : 'OPEN'} → ${satSummary.nextOpenSession.config.city}`,
      note: 'Each session checks its own local weekday calendar, never the viewer’s calendar date.',
    });
  }

  // 16. Non-DST invariance check: India & Tokyo stay fixed year-round
  {
    const janIst = getTimeZoneOffsetMinutes(Date.UTC(2026, 0, 15, 12, 0), 'Asia/Kolkata');
    const julIst = getTimeZoneOffsetMinutes(Date.UTC(2026, 6, 15, 12, 0), 'Asia/Kolkata');
    const janJst = getTimeZoneOffsetMinutes(Date.UTC(2026, 0, 15, 12, 0), 'Asia/Tokyo');
    const julJst = getTimeZoneOffsetMinutes(Date.UTC(2026, 6, 15, 12, 0), 'Asia/Tokyo');
    results.push({
      id: 'non-dst-fixed-zones',
      name: 'Non-DST Zone Invariance (India & Tokyo)',
      category: 'DST',
      passed: janIst === 330 && julIst === 330 && janJst === 540 && julJst === 540,
      expected: 'IST +5:30 / +5:30 · JST +9 / +9',
      actual: `IST +${janIst / 60}/+${julIst / 60} · JST +${janJst / 60}/+${julJst / 60}`,
      note: 'No false DST shifts applied to Asia/Kolkata or Asia/Tokyo.',
    });
  }

  return results;
}
