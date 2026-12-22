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

  // A round accepts exactly one resolved player. Wrong answers still consume the attempt.
  function submitOneAnswer(roundState, playerClubs, displayedClubs) {
    if (!roundState || roundState.answerSubmitted) {
      return { accepted: false, points: 0, matches: [] };
    }
    const result = scorePlayer(playerClubs, displayedClubs);
    roundState.answerSubmitted = true;
    roundState.answerPoints = result.points;
    roundState.answerMatches = result.matches;
    return { accepted: true, ...result };
  }

  window.CLUB_GUESS_RULES = { normalizeClub, scorePlayer, submitOneAnswer };
})();
