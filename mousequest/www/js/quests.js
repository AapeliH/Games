// Quests handed out by characters on the overworld (see npcs in worldmap.js).
// A quest goes: not started -> 'given' (you talked to the giver) -> 'done'
// (you came back with the goal met and got the reward).
// Goal: clear the level with id `level`. Reward: the spell `spell`.
// Dialog lines are at most 36 characters so they fit the dialog box.
// {action} tokens such as {magic} show the button for that action on the
// device in use (J on keyboard, Y on a gamepad).

export const QUESTS = {
  fireball: {
    level: 'hilltops',
    spell: 'fireball',
    offer: [
      'GREETINGS, LITTLE MOUSE.',
      'I AM ZANDOR, WIZARD OF THE VALE.',
      'CLEAR THE HILLTOP WOODS AND COME',
      'BACK. I SHALL TEACH YOU FIREBALL!',
    ],
    waiting: ['THE HILLTOP STAIRS ARE NEARBY.', 'CLEAR THE WOODS, THEN RETURN.'],
    reward: [
      'THE WOODS ARE SAFE! WELL DONE.',
      'YOU LEARNED: FIREBALL!',
      '4 BLOCKS AWAY, 20 DAMAGE.',
      'CAST: {magic}   SWITCH SPELL: {spell}',
    ],
    done: ['FIRE IS A GOOD SERVANT', 'BUT A BAD MASTER. USE IT WISELY!'],
  },
};

// Talk to a quest giver: moves the quest forward and returns the lines to show
export function talkQuest(game, id) {
  const q = QUESTS[id];
  const state = game.quests[id];
  if (state === 'done') return q.done;
  if (game.cleared.has(q.level)) {
    game.quests[id] = 'done';
    game.learnSpell(q.spell);
    return q.reward;
  }
  if (state === 'given') return q.waiting;
  game.quests[id] = 'given';
  return q.offer;
}

// Does the giver have something new to say? (shows a ! over their head)
export function questAlert(game, id) {
  const q = QUESTS[id];
  const state = game.quests[id];
  if (state === 'done') return null;
  if (game.cleared.has(q.level)) return '#f8d838'; // reward ready
  return state === 'given' ? null : '#ffffff';
}
