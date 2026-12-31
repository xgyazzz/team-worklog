export interface TimeOption {
  minutes: number;
  label: string;
}

/**
 * 5分刻みの時刻選択肢を生成する
 * @param maxHour 終了時刻は 28 (28:00) まで対応
 */
export function generateTimeOptions(minMinutes: number, maxMinutes: number, step = 5): TimeOption[] {
  const options: TimeOption[] = [];
  for (let m = minMinutes; m <= maxMinutes; m += step) {
    options.push({
      minutes: m,
      label: formatMinutesToClock(m),
    });
  }
  return options;
}

export const START_TIME_OPTIONS = generateTimeOptions(0, 27 * 60 + 55, 5);
export const END_TIME_OPTIONS = generateTimeOptions(5, 28 * 60, 5);
export const BREAK_TIME_OPTIONS: TimeOption[] = (() => {
  const list: TimeOption[] = [];
  for (let m = 0; m <= 180; m += 5) {
    list.push({
      minutes: m,
      label: formatDurationCompact(m),
    });
  }
  return list;
})();

export function formatMinutesToClock(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatDurationJapanese(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) {
    return `${m}分`;
  }
  return `${h}時間${String(m).padStart(2, '0')}分`;
}

export function formatDurationCompact(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return `${h}時間${String(m).padStart(2, '0')}分`;
}

export interface WorkDurationResult {
  valid: boolean;
  workMinutes: number;
  error?: string;
}

export function calcWorkMinutes(
  startMinutes: number,
  endMinutes: number,
  breakMinutes: number
): WorkDurationResult {
  if (endMinutes <= startMinutes) {
    return {
      valid: false,
      workMinutes: 0,
      error: '終了時刻は開始時刻より後にしてください。',
    };
  }
  if (breakMinutes < 0) {
    return {
      valid: false,
      workMinutes: 0,
      error: '休憩時間は0分以上にしてください。',
    };
  }
  const gross = endMinutes - startMinutes;
  const net = gross - breakMinutes;
  if (net > 1440 || startMinutes < 0 || endMinutes > 1680 || breakMinutes > 180 ||
      ![startMinutes, endMinutes, breakMinutes].every(n => Number.isInteger(n) && n % 5 === 0)) {
    return { valid: false, workMinutes: 0, error: '5分刻みで、実働24時間以内にしてください。' };
  }
  if (net <= 0) {
    return {
      valid: false,
      workMinutes: 0,
      error: '実働時間が0分以下になっています。休憩時間を確認してください。',
    };
  }
  return {
    valid: true,
    workMinutes: net,
  };
}

export function getTodayIsoDate(now = new Date()): string {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now);
}

export function getMonthStartIsoDate(isoDate: string): string {
  return `${isoDate.slice(0, 7)}-01`;
}

export function isSameYearMonth(dateA: string, dateB: string): boolean {
  return dateA.slice(0, 7) === dateB.slice(0, 7);
}

/**
 * スプレッドシートの自動日付変換で返された文字列を HH:mm 形式に整える
 */
export function formatClockCell(raw: string): string {
  const s = String(raw || '').replace(/^'/, '').trim();
  if (!s) return '';
  if (/^\d{1,2}:\d{2}$/.test(s)) {
    const [h, m] = s.split(':');
    return `${h.padStart(2, '0')}:${m}`;
  }
  const match = s.match(/\b(\d{2}):(\d{2}):\d{2}\s+GMT/);
  if (match) {
    return `${match[1]}:${match[2]}`;
  }
  return s;
}
