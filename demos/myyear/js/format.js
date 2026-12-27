(function (app) {
  "use strict";

  const numberFormatters = new Map();
  const percentFormatters = new Map();
  const longDateFormatters = new Map();
  const shortWeekdayFormatters = new Map();

  function cached(cache, key, factory) {
    let formatter = cache.get(key);
    if (!formatter) {
      formatter = factory();
      cache.set(key, formatter);
    }
    return formatter;
  }

  // Construction en date locale pour éviter tout décalage de fuseau horaire (UTC).
  function parseLocalDate(iso) {
    const [year, month, day] = iso.split("-").map(Number);
    return new Date(year, month - 1, day);
  }

  function number(value, locale) {
    return cached(numberFormatters, locale, () => new Intl.NumberFormat(locale)).format(Number(value));
  }

  function percent(value, total, locale, naLabel) {
    if (!total) return naLabel;
    const fmt = cached(
      percentFormatters,
      locale,
      () => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
    );
    return `${fmt.format((value * 100) / total)}%`;
  }

  function longDate(iso, locale) {
    const fmt = cached(
      longDateFormatters,
      locale,
      () => new Intl.DateTimeFormat(locale, {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
      })
    );
    return fmt.format(parseLocalDate(iso));
  }

  function shortWeekday(iso, locale) {
    const fmt = cached(
      shortWeekdayFormatters,
      locale,
      () => new Intl.DateTimeFormat(locale, { weekday: "short" })
    );
    return fmt.format(parseLocalDate(iso)).replace(".", "");
  }

  function hour(index) {
    return String(index).padStart(2, "0");
  }

  // Durée en heures décimales : 7.67 -> "7 h 40", 0.4 -> "24 min".
  function duration(hours) {
    const minutes = Math.round(Math.abs(hours) * 60);
    if (!minutes) return "0 h";
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    if (!h) return `${m} min`;
    return m ? `${h} h ${String(m).padStart(2, "0")}` : `${h} h`;
  }

  // Écart signé ; "=" en dessous d’une minute.
  function durationChange(hours) {
    if (Math.round(Math.abs(hours) * 60) === 0) return "=";
    return `${hours > 0 ? "+" : "−"}${duration(hours)}`;
  }

  // Accepte les deux écritures du navigateur : "rgb(173, 75, 77)" et "color(srgb 0.68 0.29 0.3)".
  function isDark(color) {
    const scale = color.startsWith("rgb") ? 255 : 1;
    const [r, g, b] = color.match(/[\d.]+(?:e-?\d+)?/g).slice(0, 3).map(value => (Number(value) / scale) ** 2.2);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.18;
  }

  app.format = { number, percent, longDate, shortWeekday, hour, duration, durationChange, isDark };
})(globalThis.MyYear ??= {});
