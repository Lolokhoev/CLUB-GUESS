(() => {
  "use strict";
  const CLUB_ALIASES = new Map([
    ["inter milan","internazionale"],
    ["inter","internazionale"],
    ["internazionale","internazionale"],
    ["ajax","ajax amsterdam"],
    ["ajax amsterdam","ajax amsterdam"],
    ["psg","paris saint germain"],
    ["paris saint germain","paris saint germain"],
    ["man city","manchester city"],
    ["man utd","manchester united"],
    ["manchester utd","manchester united"],
    ["spurs","tottenham hotspur"],
    ["tottenham","tottenham hotspur"],
    ["athletic bilbao","athletic club"],
    ["athletic club","athletic club"],
    ["porto","fc porto"],
    ["fc porto","fc porto"],
    ["bayern","bayern munich"],
    ["bayer 04 leverkusen","bayer leverkusen"],
    ["bayer leverkusen","bayer leverkusen"],
    ["bayer 04","bayer leverkusen"],
    ["leverkusen","bayer leverkusen"],
    ["fc koln","fc cologne"],
    ["1 fc koln","fc cologne"],
    ["atletico","atletico madrid"],
    ["sporting lisbon","sporting cp"],
    ["sporting cp","sporting cp"],
    ["wolves","wolverhampton wanderers"],
    ["wolverhampton","wolverhampton wanderers"],
    ["as monaco","monaco"],
    ["monaco","monaco"],
    ["brighton","brighton and hove albion"],
    ["brighton hove albion","brighton and hove albion"],
    ["brighton and hove albion","brighton and hove albion"],
    ["ssc napoli","napoli"],
    ["napoli","napoli"],
    ["ac milan","ac milan"],
    ["milan","ac milan"],
    ["galatasaray","galatasaray"],
    ["fenerbahce","fenerbahce"],
    ["fenerbahce sk","fenerbahce"],
    ["1 fc koln","fc cologne"],
    ["fc koln","fc cologne"],
    ["fc koln","fc cologne"],
    ["paris sg","paris saint germain"],
    ["paris saint germain","paris saint germain"],
    ["manchester city fc","manchester city"],
    ["manchester united fc","manchester united"],
    ["new york city fc","new york city"],
    ["new york red bulls","new york red bulls"],
    ["new york cosmos","new york cosmos"],
    ["la galaxy","la galaxy"],
    ["los angeles fc","lafc"]
  ]);
  const normalizeClub = value => {
    const normalized=String(value || "")
      .toLocaleLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/ё/g, "е")
      .replace(/[^a-zа-я0-9]+/gi, " ")
      .trim()
      .replace(/\s+/g, " ");
    return CLUB_ALIASES.get(normalized) || normalized;
  };

  function scorePlayer(playerClubs, displayedClubs) {
    const career = new Set((Array.isArray(playerClubs) ? playerClubs : []).map(normalizeClub));
    const uniqueDisplayed = [...new Set((Array.isArray(displayedClubs) ? displayedClubs : []).map(normalizeClub).filter(Boolean))];
    const matches = uniqueDisplayed.filter(club => career.has(club));
    return { points: Math.min(3, matches.length), matches };
  }

  // Wrong guesses do not consume the round: players can keep trying until the timer ends.
  function submitGuess(roundState, playerClubs, displayedClubs) {
    if (!roundState || roundState.answerSubmitted) {
      return { accepted: false, correct: false, points: 0, basePoints: 0, hintsUsed: 0, matches: [] };
    }
    const result = scorePlayer(playerClubs, displayedClubs);
    if (result.points === 0) {
      roundState.wrongGuesses = Math.max(0, Number(roundState.wrongGuesses) || 0) + 1;
      return { accepted: true, correct: false, ...result, basePoints: 0, hintsUsed: 0, points: 0 };
    }
    const hintsUsed = Math.min(3, Math.max(0, Math.trunc(Number(roundState.hintsUsed) || 0)));
    const points = Math.max(0, result.points - hintsUsed);
    roundState.answerSubmitted = true;
    roundState.answerPoints = points;
    roundState.answerBasePoints = result.points;
    roundState.answerMatches = result.matches;
    roundState.answerHintsUsed = hintsUsed;
    return { accepted: true, correct: true, ...result, basePoints: result.points, hintsUsed, points };
  }

  window.CLUB_GUESS_RULES = { normalizeClub, scorePlayer, submitGuess };
})();
