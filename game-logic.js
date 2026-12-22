(() => {
  "use strict";
  const normalizeClub = value => String(value || "")
    .toLocaleLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ё/g, "е")
    .replace(/[^a-zа-я0-9]+/gi, " ")
    .trim()
    .replace(/\s+/g, " ");

  function scorePlayer(playerClubs, displayedClubs) {
    const career = new Set((Array.isArray(playerClubs) ? playerClubs : []).map(normalizeClub));
    const uniqueDisplayed = [...new Set((Array.isArray(displayedClubs) ? displayedClubs : []).map(normalizeClub).filter(Boolean))];
    const matches = uniqueDisplayed.filter(club => career.has(club));
    return { points: Math.min(3, matches.length), matches };
  }

  window.CLUB_GUESS_RULES = { normalizeClub, scorePlayer };
})();
