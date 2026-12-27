(function (app) {
  "use strict";

  const ACTIVITY_CODES = [
    "SL", "G", "D", "SC", "F", "S", "E", "W", "P", "DP", "A", "TK", "WT", "T"
  ];

  const ACTIVITY_SOURCE = {
    SL: "Sleep",
    G: "Gaming",
    D: "Downtime",
    SC: "School",
    F: "Family Time",
    S: "Social",
    E: "Exercise",
    W: "Work",
    P: "Productive stuff",
    DP: "Dating/Partner",
    A: "Appointments",
    TK: "Tasks",
    WT: "Wasted time",
    T: "Travel"
  };

  const STATUS = {
    FULL: "Complet",
    PARTIAL: "Partiel",
    EMPTY: "Aucune donnée",
    MISSING_DATE: "Date absente de la source",
    MISSING_YEAR: "Année absente",
    FUTURE: "À venir"
  };

  const THEMES = ["main", "observatoire"];

  const HOURS = 24;
  const DATA_URL = "data/My_years_in_review_megatable.csv";
  const STORAGE = {
    language: "myYearLanguage",
    designVersion: "myYearDesignVersion"
  };

  app.config = {
    ACTIVITY_CODES,
    ACTIVITY_SOURCE,
    THEMES,
    STATUS,
    HOURS,
    DATA_URL,
    STORAGE
  };
})(globalThis.MyYear ??= {});
