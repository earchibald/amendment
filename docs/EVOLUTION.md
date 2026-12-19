# Amendment: evolution record

This document tracks the game as it changes. Git holds the version history of this file and of the game.

- Game: a local web service. `README.md` gives the start command. Games 1 to 34 were played on a Claude artifact page.
- Rule texts in force: `rulesets/<n>/rules.json` of the active ruleset. The Rules tab of the service shows them.
- Current version: **0.34.5**
- Current ruleset: **33**

## Version scheme

- The **ruleset number** increases by one each time a rule or a table default changes.
- The **version** is `major.minor.patch`. A rule change increases `minor`. A technical or design change with no rule change increases `patch`.

## Rules in force (ruleset 33)

| No. | Rule | Source |
|-----|------|--------|
| §1 | The game ends when a player discards all their cards. The player with more points then wins (§24). (Until ruleset 24: to win, a player must discard all their cards.) | Initial specification. Changed by amendment 26 (user). |
| §2 | To begin, shuffle the two jokers, the two thieves (§25), the two builders (§26) and the two merchants (§29) into the 52 cards. Deal 15 cards to each player. The other 30 cards form the blind draw deck, face down, and no player sees them. (Until ruleset 28: the jokers and thieves started in the deck.) | Amendment 30 (user). Earlier forms: initial specification, amendments 6, 20 and 27. |
| §3 | The winner may make one change: a new rule, a technical or design input for future rounds, or a change to or removal of an existing rule. | Initial specification |
| §4 | The loser has one objection per game. The objection rejects the first proposal. The winner then makes a second proposal, which cannot be overridden. | Initial specification |
| §5 | A discard must match the top card of the discard pile in suit or in rank. A player who cannot discard must pick up the top 2 cards of the discard pile and 1 card from the blind draw deck. | Amendment 2 (game 2, user), changed by amendment 23 (game 23, Claude). Before the change, the pick-up was the top 3 cards of the pile. |
| §6 | A player who discards a card of the same rank as the top card takes another turn. | Amendment 4 (game 4, Claude) |
| §7 | After a pick-up, the rest of the discard pile goes to the blind draw deck. The deck is then shuffled. | Amendment 5 (game 5, Claude), changed by amendment 21 (game 21, Claude). Before the change, the rest of the pile left the game. |
| §8 | An ace is wild. A player can discard an ace on any card. | Amendment 7 (game 7, Claude, second proposal) |
| §9 | A player receives one green gem for each extra turn and one blue gem for each game won. Gems persist over games. The game screen shows the tallies. | Amendment 8 (game 8, user) |
| §10 | A player who must pick up can pay 5 green gems instead. The player then takes no cards, the pile stays, and the turn ends. | Amendment 9 (game 9, Claude) |
| §11 | A player can spend one blue gem to flip a coin. On heads, the opponent takes the top 5 cards of the pile. On tails, the player who spent the gem takes the top 2 cards. If the pile holds fewer cards, the player takes all of them. | Amendment 10 (game 10, user) |
| §12 | The loser of a game receives 3 green gems. | Amendment 11 (game 11, Claude) |
| §13 | A Jack-Queen-King flush is three cards: the jack, the queen and the king of one suit, all in one hand. On their turn, the player can set the three cards aside in place of a discard. The player then chooses one number from 2 to 10, and the cards of that number are also wild. | Amendment 12 (game 12, user) |
| §14 | When a player discards a queen, the discard pile reverses. The bottom card becomes the top card, and the next discard must match it. | Amendment 14 (game 14, user won and delegated the rule to Claude) |
| §15 | When a player discards a 2, the opponent must take the bottom card of the discard pile. | Amendment 15 (game 15, Claude) |
| §16 | When a player discards a king, the opponent misses their next turn. | Amendment 16 (game 16, Claude) |
| §17 | When a player discards a jack, the player with more cards gives one card of their choice to the other player. | Amendment 17 (game 17, Claude) |
| §18 | The loser of a game starts the next game with 3 cards fewer. Those 3 cards are set aside face down with the others. | Amendment 18 (game 18, Claude) |
| §19 | The cards set aside form a blind draw deck. When cards are added to the deck, the deck is shuffled. On their turn, a player may draw 4 cards from the deck in place of a discard or a pick-up. | Amendment 20 (game 20, user) |
| §20 | Two jokers are in the game. They are shuffled in before the deal (§2). (Until ruleset 22: as soon as the discard pile held at least 5 cards.) The winner of the first game in which a joker is played receives a bonus: that winner determines what the joker does. | Amendment 22 (game 22, user) |
| §21 | When a player discards the joker, a wheel of 8 results spins. Four results are good for that player: the opponent draws 3 cards from the deck, the opponent takes 2 cards at random from the hand of the player, the player plays again, or the player receives 3 points. Three results are neutral: each player receives 1 point, each player draws 1 card from the deck, or the players swap hands. (Until ruleset 26: 5 green gems, and a reversal of the pile.) One result is bad: the player draws 3 cards from the deck. | Joker bonus of §20 (game 24, Claude). The user designed the wheel and its ratio of 4 good, 3 neutral and 1 bad. Claude selected the 8 results. |
| §22 | On their turn, a player can pay 10 green gems. The opponent then draws 2 cards from the blind draw deck. The payment does not end the turn. | Amendment 24 (Claude). The user accepted it. |
| §23 | If a player loses 3 games in a row, a wall stands in front of their hand in the next game. Each card that would enter that hand has 1 chance in 2 to be rejected. A rejected card goes to the blind draw deck, and the deck is shuffled. The wall lasts for one game. | Amendment 25 (user) |
| §24 | Points decide the winner of a game. The first player to discard all their cards receives 10 points. A Jack-Queen-King flush gives 3 points. A coin flip gives 2 points to the player who flips on heads, and 1 point to the opponent on tails. A queen that reverses the pile, a 2 that moves the bottom card and a king that makes the opponent miss a turn each give 1 point. The wheel can also give points (§21). | Amendment 26 (user). Values from amendment 28 (user); Claude selected the numbers. |
| §25 | The game has one thief for each player, so two thieves. They are shuffled in before the deal (§2). A thief matches any card, and any card can follow it. When a player discards a thief, that player takes up to 3 points from the opponent. | Amendment 29 (user): the user assigned Claude to design one new special card, with a count that depends on the number of players. Claude designed the thief. |
| §26 | The game has one builder for each player, so two builders. On their turn, a player who holds a builder can pay 3 green gems to build a tower on their side. The builder is then out of the game and shows in the graveyard. While a tower stands, each award of points to its owner is 1 point higher. | Amendment 31 (user): a new card that, with a payment of green gems, is consumed and creates a structure on the side of the player. Claude selected the name, the cost and the effect of the structure. |
| §27 | When the game ends, the player who still holds cards loses 2 points for each joker, thief or builder in their hand. A score does not go below 0. | Amendment 32 (Claude). The user accepted it. |
| §28 | When a player discards a thief and the opponent has a tower, the thief knocks down one tower of the opponent and takes no points. When the opponent has no tower, the thief takes up to 3 points (§25). | Amendment 33 (Claude). The user accepted it with this reading: the tower is consumed, and later thieves take points again. |
| §29 | The game has one merchant for each player, so two merchants. On their turn, a player can play a merchant at no cost and choose one rank from ace to king. The merchant is then out of the game, and a market stands on it on the side of that player. While the market stands, each card of that rank that the player discards on the same suit gives 1 extra point. When the player discards it on the same rank, the player draws 1 card from the draw deck and still takes the extra turn. | Amendment 34 (user): a new character card that underpins a building related to the character. Claude selected the merchant and the market. |

## Table defaults (ruleset 33)

The initial rules do not say how a turn works. The defaults fill that gap so that the game can run. They are not rules. A winner can replace a default through §3.

| No. | Default | Reason |
|-----|---------|--------|
| D1 | A coin flip selects the player who discards first. | No rule names a first player. |
| D2 | Players alternate turns. | No rule defines turn order. |
| D3 | On a turn, a player discards one card or, under §5, picks up cards. | Changed in ruleset 2 to agree with §5. |
| D4 | Each player sees only their own cards. | Usual card game convention. |
| D5 | The deck is shuffled before the deal. | Usual card game convention. |
| D6 | On an empty discard pile, any card is a legal discard. | §5 names no match for an empty pile. |
| D7 | A pick-up ends the turn. | §5 does not say if the player then discards. |
| D8 | If the pile holds fewer than 2 cards, the player picks up all of them. If the deck is empty, the player picks up the top 3 cards of the pile. The other player does not see the card from the deck. The player takes the deck card before the rest of the pile goes to the deck. | §5 does not state these points. Changed in ruleset 20. |
| D9 | A discard on an empty pile is not a rank match. An extra turn is a full turn, with the pick-up duty of §5. | Stated in the proposal for §6. |
| D11 | The card after an ace must match the ace in suit or in rank, or be an ace. An ace on an ace is a rank match under §6. | §8 does not say what follows an ace. |
| D21 | One joker is in the deck at the start of each game, in addition to the cards set aside. The deck thus starts with 7 or 10 cards. A player can discard the joker on any card, and any card can follow it. Each result of the wheel has 1 chance in 8. A joker that is the last card of a player wins, with no spin. A player who gives 2 cards keeps at least 1 card. If the deck holds too few cards, the player draws all that it holds. After a swap, Claude knows the hand of the user, because Claude held those cards. | §20 and §21 do not state these points. |
| D22 | A player can make the payment of §22 only when the deck holds a card. If the deck holds 1 card, the opponent draws that card. A player can make the payment more than one time in a turn. | §22 does not state these points. |
| D23 | The wall acts on each card that would enter the hand after the deal, from any source: a pick-up, a coin flip, a bottom card, a given card, a wheel result, a forced draw and a draw that the player selects. It does not act on a swap of hands. After the game with the wall, the count of losses starts again at 0. A game that ends as a draw does not change the count. The count started with game 25, which Claude lost. | §23 does not state these points. |
| D24 | Each game starts with 0 points for each player. If the points are equal when the game ends, the player who discarded all their cards wins. A game that reaches 400 discards is a draw and gives no points. | §24 does not state these points. |
| D25 | With the loss of §18, the loser starts with 12 cards and the winner with 15. The 3 cards go to the deck, which then holds 27 cards. Each of the two jokers spins the wheel of §21. | §2 does not state these points. |
| D26 | The player with no cards can lose the game, if the opponent has more points. With equal points, the player with no cards wins. A card gives its points only when its effect occurs. The award for the last card rose from 1 point to 10, so that it stays the largest award. The values are a first balance. | §24 does not state these points. |
| D27 | If the opponent holds fewer than 3 points, the thief takes all of them. A thief that is the last card of a player takes its points first, and the player then receives the 10 points of the last card. A thief gives no extra turn. With the loss of §18, the deck holds 29 cards. | §25 does not state these points. |
| D28 | A build ends the turn. The tower stands until the game ends. Two towers of one player add 2 points to each award. A tower does not change the 10 points of the last card or the points that a thief takes. A player can also discard a builder without payment: it then matches any card, any card can follow it, and no tower stands. The graveyard also shows the cards of each Jack-Queen-King flush. With the loss of §18, the deck holds 31 cards. | §26 does not state these points. |
| D29 | A merchant does not go on the discard pile, so a player can play it on any of their turns. The play ends the turn. Each discard of a market card that is not a rank match counts as the same suit: a suit match, a wild card, a first discard or a card on a joker, thief or builder. The market stands until the game ends, and a thief does not knock it down. A tower also adds its point to the market point. A merchant in hand at the end of the game costs no points under §27. With the loss of §18, the deck holds 33 cards. | §29 does not state these points. |
| D20 | A draw from the deck ends the turn. The pile stays, because a draw is not a pick-up under §7. If the deck holds fewer than 4 cards, the player draws all of them. An empty deck gives no draw. A player does not see the cards that the other player draws. Cards go to the deck at the deal, under §7 and under §20. | §19 does not state these points. |
| D19 | Under §18, the loser starts with 20 cards, the winner with 23, and 9 cards are set aside. §18 overrides the even division of §2 for that game. A draw keeps the hand sizes of the game before it. The browser of the user stores the name of the last loser. The first game under §18 counts the user as the loser, because the user lost game 18. | §18 does not state these points. |
| D18 | A jack must match the top card before the player can discard it. The cards are counted after the jack leaves the hand. With equal hands, the jack has no effect. The card is given before the next turn starts. A jack on a jack is a rank match under §6, and the card is still given. A jack that is the last card of a player wins. A jack in a Jack-Queen-King flush is set aside, so it has no effect. | §17 does not state these points. |
| D17 | A king must match the top card before the player can discard it. The player who discards a king plays again at once. That turn is a full turn, with the pick-up duty of §5. A king on a king is a rank match under §6 and gives one more turn, not two. A king gives no green gem. A king in a Jack-Queen-King flush is set aside, so it has no effect. | §16 does not state these points. |
| D16 | A 2 must match the top card before the player can discard it. The opponent takes the bottom card, and the rest of the pile stays, because this is not a pick-up under §7. If the pile holds only the 2, the opponent takes no card. A 2 on a 2 is a rank match under §6, and the opponent still takes the bottom card. A 2 that is the last card of a player wins. | §15 does not state these points. |
| D15 | A queen must match the top card before the player can discard it. A queen on a queen is a rank match under §6, and then the pile reverses. A pile of one card does not change. A queen that is the last card of a player wins, and the pile does not reverse. The page shows the bottom card of the pile at all times. | §14 does not state these points. |
| D14 | A Jack-Queen-King flush ends the turn. The three cards leave the game and are shown. The chosen number is a rank: all cards of that number are wild, for both players, until the game ends. A player cannot choose a number that is wild already. A player who sets aside their last cards wins. | §13 does not state these points. |
| D13 | A player flips the coin only on their own turn and only when the pile holds a card. The flip does not end the turn. A player can flip more than once in a turn. A coin flip is not a pick-up, so §7 does not apply and the rest of the pile stays. | §11 does not say when a player can flip or what happens to the pile. |
| D12 | Green gems have the use that §10 gives. Blue gems have the use that §11 gives. The count started at zero with ruleset 7. The browser of the user stores the gems. | §9 gives gems no use and no start value. |
| D10 | A game that reaches 400 discards ends as a draw. A draw gives no amendment. | Under ruleset 3, some games do not end. See the known properties. |

## Known properties of ruleset 33

- A market is free, so a player has no reason to keep a merchant. In 300 simulated games, the players opened 325 markets.
- Points matter more again. The player with no cards lost on points in 26 games of 300, against 13 before.
- No game was a draw and no game stopped. The median length was 37 discards. Claude won 172 games.

## Known properties of ruleset 32 (superseded)

- Game 33 was the first real game that the points decided: the user discarded the last card, and Claude won 17 to 10.
- In 300 simulated games, thieves knocked down 114 of 256 towers. The player with no cards lost on points in 13 games, against 20 before.
- No game was a draw and no game stopped. The median length was 37 discards. Claude won 173 games.

## Known properties of ruleset 31 (superseded)

- In 300 simulated games, §27 applied in 30 games and removed 60 points in total. So its effect is small.
- The player with no cards lost on points in 20 games of 300. No game was a draw and no game stopped. The median length was 38 discards. Claude won 188 games.

## Known properties of ruleset 30 (superseded)

- The simulated players built a tower each time they could. In 300 games they built 280 towers. Payments under §10 fell to 458, against 630, because the gems went to towers.
- Points matter more. The player with no cards lost on points in 21 games of 300, against 11 before.
- No game was a draw and no game stopped. The median length was 39 discards. Claude won 184 games.

## Known properties of ruleset 29 (superseded)

- A player can now hold a joker or a thief from the first turn. The two hands hold about 2 of the 4 special cards at the start.
- In 300 simulated games, the players discarded 475 thieves, against 158 before. A player discarded a joker in 249 games, against 101.
- The player with no cards lost on points in 11 games of 300, against 3 before.
- No game was a draw and no game stopped. The median length was 38 discards. Claude won 176 games.

## Known properties of ruleset 28 (superseded)

- The thief makes points move between the players. In 300 simulated games, the players discarded 158 thieves. No score went below 0.
- The player with no cards lost on points in 3 games of 300, against 1 before. The last card is still decisive.
- No game was a draw and no game stopped. The median length was 40 discards. Claude won 194 games.

## Known properties of ruleset 27 (superseded)

- The last card is still decisive. In 300 simulated games, the player with no cards lost on points in 1 game. The mean score was 9.1 points for the simulated user and 12.0 for Claude.
- No game was a draw and no game stopped. The median length was 39 discards. Claude won 180 games.
- Claude does not yet play for points. It plays to discard its cards.

## Known properties of ruleset 26 (superseded)

- Hands are smaller and the deck is larger. Games are shorter: in 300 simulated games, the median length was 40 discards, against 52 before.
- A player discarded a joker in 90 of the 300 games. Blind draws rose to 347, against 256 before. Flushes fell to 52, against 177, because a hand of 15 cards seldom holds a jack, queen and king of one suit.
- No game was a draw and no game stopped. Claude won 184 games. The count of cards stayed correct in each game.

## Known properties of ruleset 25 (superseded)

- The winner of each game is the same as under ruleset 24, because the only award goes to the first player with no cards.
- In 300 simulated games, no game was a draw and no game stopped. The median length was 52 discards. Claude won 172 games.

## Known properties of ruleset 24 (superseded)

- The wall helps the player who has it, because most incoming cards are a cost. In 300 simulated games, 41 games had a wall. The player with the wall won 14 of them, or 34%. The walls rejected 294 cards.
- No game was a draw and no game stopped. The median length was 50 discards. Claude won 200 games. The count of cards stayed correct in each game.
- A player with a wall can use a draw from the deck as a cheap pass, because about half of the 4 cards go back.

## Known properties of ruleset 23 (superseded)

- The joker is in the deck from the first turn, so a player can draw it earlier. In 300 simulated games, a player discarded the joker in 70 games, about the same as before. No game was a draw and no game stopped. The median length was 53 discards. Claude won 180 games.

## Known properties of ruleset 22 (superseded)

- Green gems now have a second use. The payment of §22 costs two times the payment of §10 and does not end the turn.
- In 300 simulated games, the two players made the payment 43 times. No game was a draw and no game stopped. The median length was 52 discards, and 90% of games ended within 76 discards. Claude won 203 games.
- The simulated players made the payment only when the opponent held 4 cards or fewer. A different use is not tested.

## Known properties of ruleset 21 (superseded)

- The first game with a joker played was game 24. Claude won it and held the bonus of §20. Claude first selected a hand swap. The user then described a wheel, and Claude adopted the wheel with the swap as one result.
- The wheel favours the player of the joker: 4 results of 8 are good and 1 is bad. So a player gains from a joker in most cases.
- In 300 simulated games, a player discarded the joker in 74 games. No game was a draw and no game stopped. The median length was 51 discards, and 90% of games ended within 88 discards. Claude won 196 games.

## Known properties of ruleset 20 (superseded)

- Each pick-up now brings one unknown card into a hand. The opponent does not know that card.
- The joker reaches a hand more frequently. In 300 simulated games, a player discarded the joker in 73 games, about 1 game in 4 (1 game in 8 in ruleset 19).
- No game was a draw and no game stopped. The median length was 50 discards, and 90% of games ended within 78 discards. Claude won 203 games.

## Known properties of rulesets 18 and 19 (superseded)

- Ruleset 18 is the change to §7. Ruleset 19 adds the joker of §20. The two went live together in version 0.20.0.
- Under the new §7, cards leave the game only through a flush. The deck grows after each pick-up, so a draw of 4 cards stays possible to the end of a game.
- The joker reaches a hand only through a draw from the deck. In 300 simulated games, the joker went into the deck in all 300 games, and a player discarded it in 37 games, about 1 game in 8.
- No game was a draw and no game stopped. The median length was 50 discards, and 90% of games ended within 76 discards (74 in ruleset 17). Claude won 199 games.
- Wording note: the amendment text was "As soon as there are at least five cards in the discard deck, a joker is shuffled in". Claude read "discard deck" as the discard pile, and "shuffled in" as shuffled into the blind draw deck. The user confirmed this reading after game 22.
- The user confirmed the reading of §19 after game 22: a draw of 4 cards is a choice on each turn, in place of a discard or a pick-up.

## Known properties of ruleset 17 (superseded)

- The deck holds 6 cards, or 9 cards under §18. So a game has at most 3 draws at this time.
- A draw of 4 unknown cards costs more than a pick-up of 3 known cards. But the pile stays after a draw, and the opponent does not see the cards.
- A draw from a deck with 1 or 2 cards is cheaper than a pick-up.
- Wording note: the amendment text was "A player may choose to draw four blind draw deck cards instead of one". Claude read "instead of one" as "in place of the discard of one card". The draw is then a choice on each turn, and it also replaces a pick-up. The user must confirm this reading.
- In 300 simulated games, the players drew from the deck 266 times, about 0.9 times per game. No game was a draw and no game stopped. The median length was 52 discards. Claude won 189 games (176 in the last run of ruleset 16).

## Known properties of ruleset 16 (superseded)

- The 3 cards of §18 changed the result very little in simulation. In 300 games, the automatic player started 220 games with 20 cards and won 58 of them, which is 26%. Claude started 80 games with 20 cards and won 58 of them, which is 72%.
- Claude won 220 of the 300 games (209 in the last run of ruleset 15). The difference is within the usual variation of this test.
- The probable cause: a pick-up moves 3 cards and a coin flip moves up to 5, so a start difference of 3 cards disappears quickly. §17 also works against the player with fewer cards.
- The automatic player plays almost at random. The rule can help a human player more than these figures show.
- No game was a draw and no game stopped. The median length was 49 discards.

## Known properties of ruleset 15 (superseded)

- A jack helps the player with more cards. The player who is ahead must hold a jack back or lose a turn of progress.
- The giver selects the card. A giver gives a card with no use, so the gift is small help or a load for the other player.
- Each of the jack, the queen and the king now has an effect, and each is also part of the flush of §13.
- In 300 simulated games, a jack moved a card 897 times, about 3 times per game. No game was a draw and no game stopped. The median length was 51 discards.
- Claude won 205 of the 300 games (215 in ruleset 14). The automatic player gives a card at random and discards a jack at random.

## Known properties of ruleset 14 (superseded)

- A king is useful only when the player holds a card to follow it. A player with no match after a king must pick up.
- A king now has two uses that compete: the missed turn of §16 and the flush of §13.
- In 300 simulated games, a player missed a turn 761 times, about 2.5 times per game. No game was a draw and no game stopped. The median length was 51 discards.
- Claude won 215 of the 300 games (189 in ruleset 13). Part of this increase comes from the test method. The automatic player discards a king at random, and Claude discards a king only when it holds a card to follow it.

## Known properties of ruleset 13 (superseded)

- A 2 gives a known card to the opponent, because the bottom card is public. A queen changes the bottom card, so a queen and then a 2 let a player select the card.
- The player who takes the bottom card can receive a useful card, such as an ace. A player must look at the bottom card before they discard a 2.
- If a flush makes the 2s wild, a player can discard a 2 on any card and the opponent takes the bottom card each time.
- In 300 simulated games, a player took the bottom card 1191 times, about 4 times per game. No game was a draw and no game stopped. The median length was 52 discards (48 in ruleset 12), and 90% of games ended within 65 discards.
- Claude won 187 of the 300 games (192 in ruleset 12).

## Known properties of ruleset 12 (superseded)

- The bottom card of the pile is public. A player can plan a queen: the bottom card becomes the card that the opponent must match.
- After a reversal, the queen is the bottom card. A second queen brings the first queen back to the top.
- A reversal changes which cards a pick-up takes. The top 3 cards after a reversal are the oldest 3 cards of the pile.
- A queen in a Jack-Queen-King flush is set aside, not discarded. It does not reverse the pile.
- In 300 simulated games, the pile reversed 806 times, about 2.7 times per game. No game was a draw and no game stopped. The median length was 48 discards, and 90% of games ended within 60 discards.
- Claude won 192 of the 300 games (208 in ruleset 11). Claude played with its rough memory (T7) in this simulation.

## Known properties of ruleset 11 (superseded)

- A Jack-Queen-King flush removes 3 cards from a hand in one turn. That is the largest single reduction of a hand in the game.
- The chosen number is wild for both players, so a player gains most from a number that they hold and the opponent does not.
- A wild card of the same rank as the top card is a rank match and gives an extra turn under §6.
- In 300 simulated games, the players set aside 205 flushes, about 0.7 per game. No game was a draw. The median length was 48 discards.
- Claude won 223 of the 300 games (188 in ruleset 10). In the simulation, the automatic player chose its wild number at random, and Claude chose the number that it held most.
- Wording note: the amendment text was "If a player has the jack queen and king of one suit that is Jack King flush, they may be set aside instead of playing on one turn, and they will make one numbered card of the players's choice and additional wild card". Claude read "one numbered card" as one rank, such as all 7s, and not as one single card. The user confirmed this reading after game 13.

## Known properties of ruleset 10 (superseded)

- The loser of a game now receives 3 green gems, which is more than half of one payment under §10. A draw gives no gems.
- The rule applies from game 11. The page gives the user 3 green gems once for that game, because the user lost it before the rule was on the page.
- In 300 simulated games, Claude won 188 (229 in ruleset 9). No game was a draw. The median length was 48 discards. The players made about 3.5 payments per game (about 3 in ruleset 8).

## Known properties of ruleset 9 (superseded)

- A coin flip gives the opponent 2.5 cards on average and gives the player who flips 1 card on average. A flip is therefore good for the player who flips.
- The winner of a game receives a blue gem, so a win gives one more flip in a later game.
- The cards come from the top of the pile, so a flip also changes the card that the next discard must match.
- In 300 simulated games, the players made 299 flips. No game was a draw. The median length was 49 discards and the 90th percentile was 63.
- Claude won 229 of the 300 games (213 in ruleset 8). In the simulation, both players flipped when the opponent held at most 5 cards and the pile held at least 5 cards.
- Wording note: the amendment text was "A blue gem may be spent to flip a coin if the coin is heads, the opponent gets five cards or however, many cards are in the pile, and if the coin is tails, then the player spending the blue coin gains two cards or a number of cards in the pile, whichever is smaller". Claude read "whichever is smaller" as valid for the two cases.

## Known properties of ruleset 8 (superseded)

- Green gems now have a use, so a result in one game changes the next game. A player with more green gems can avoid more pick-ups.
- At adoption, Claude held 14 green gems and the user held 9.
- After a payment the pile stays, so the other player must match the same top card.
- In 300 simulated games, the players made 838 payments, about 2.8 per game. No game was a draw. The median length fell to 45 discards and the 90th percentile to 55.
- Claude won 213 of the 300 games (191 in ruleset 7). In the simulation, both players paid when they held 5 green gems and at most 8 cards.

## Known properties of ruleset 7 (superseded)

- Gems are a tally only. They do not change play, so the test figures of ruleset 6 still apply (300 new simulated games: 191 wins for Claude, no draw, median 53 discards).
- The gems are in the local storage of the browser. A different browser or device shows a different count, and cleared browser data removes the gems.
- A rank match on the last card of a hand gives no green gem, because the game ends and no extra turn occurs.
- Wording note: the amendment text was "For each extra turn, they get, a player receives one green gem which persists over games for each game one in addition to making a rule. The player receives one blue gem there to be shown and tallied on the game screen." Claude read "for each game one" as "for each game won".

## Known properties of ruleset 6 (superseded)

- An ace is always a legal discard, so a player who holds an ace never has to pick up.
- Claude does not give an ace a special value. It plays an ace by the same method as other cards. A player who keeps aces for a turn with no other match has an advantage over this method.
- In 300 simulated games against simple automatic players, Claude won 207 and no game was a draw. The median length was 52 discards and the 90th percentile was 69. The automatic players also give an ace no special value.
- Options tested and not proposed for amendment 7: the player who picks up leads the next card (17 draws in 300 games, 224 wins for Claude); a pick-up of 2 cards (195 wins for Claude, against 192); the loser of the last game discards first (800 games showed no advantage for the first discard).

## Known properties of ruleset 5 (superseded)

- Six cards are unknown to both players. A player who counts cards can no longer know the full hand of the other player.
- Claude plays from public information only (T7). It knows its own hand, the pile, the removed cards, and the cards that the user picked up. It estimates the rest.
- In 300 simulated games against simple automatic players, Claude won 210 and no game was a draw. The median length was 53 discards and the 90th percentile was 69.
- The win rate of Claude against the automatic players did not fall (218 of 300 in ruleset 4). The automatic players are weak, so this figure does not measure the effect on a human player.

## Known properties of ruleset 4 (superseded)

- After a pick-up the pile is empty, so the next player can discard any card (D6).
- Removed cards do not come back. The number of cards in the game therefore falls with each pick-up from a pile of more than 3 cards.
- In 300 simulated games against simple automatic players, no game was a draw. The median length was 59 discards and the 90th percentile was 76.
- Default D10 stays as a safeguard. No proof exists that a game always ends.

## Known properties of ruleset 3 (superseded)

- A rank match gives an extra turn. A player can chain rank matches and discard several cards in one turn.
- A rank match with no card to follow it forces a pick-up, because the extra turn is a full turn.

- The first player no longer wins each time. The choice of card now has an effect.
- All 52 cards are in the two hands or in the discard pile. A player who counts cards therefore knows the hand of the other player.
- A game does not always end. The record for version 0.2.0 said that a game always ends. That statement was wrong: a discard makes the pile larger again, so play can cycle.
- In 300 simulated games of ruleset 3 against simple automatic players, the median length was about 85 discards. Before default D10 and the cycle breaker T10, about 10% of the games did not end within 15,000 discards. With both in place, all games ended, and about 5% ended as a draw.
- Claude breaks a cycle when it sees a repeated position: it then discards at random (T10).
- Ruleset 2 was not measured in the same way. The four test games of ruleset 2 had 51 to 62 discards.

### Ruleset 1 (superseded)

- The player who discarded first always won, on discard 51. The coin flip of D1 decided each game.

## Technical and design inputs in force

| No. | Input | Source |
|-----|-------|--------|
| T1 | The game is a web page with 2D shaded graphics. | Initial specification |
| T2 | The game is controllable by keyboard and by mouse. | Initial specification |
| T3 | The game is accessibility-aware: labelled cards, live announcements, visible focus, reduced motion support, optional four-colour suits. | Initial specification |
| T4 | The opponent is Claude, played by the page with random discards. | Implementation choice |
| T5 | The page shows a result line for each game. A copy button is the fallback when the page cannot send to the session. | Implementation choice |
| T6 | The page offers the amendment step. If the user wins, the page takes the amendment text and sends it to the Claude session. If Claude wins, the page sends a request to the session for the amendment from Claude. | Amendment 1 (game 1, user) |
| T7 | Claude plays from public information only and does not read the hand of the user. It plays as a human player who does not count cards. It knows its own hand, the last 5 cards of the pile and the bottom card. It remembers about 40% of the older cards and about 60% of the cards that the user picked up. It makes a random legal move about once in 8 turns, and its judgement has some noise. Before ruleset 5, Claude knew the hand of the user by card counting. From ruleset 5 to ruleset 11, it kept an exact count of all public cards. | Implementation choice for ruleset 2. Revised by a note from the user with amendment 14. |
| T8 | The page dims cards that do not match. It shows a pick-up button only when the user has no match. | Implementation choice for ruleset 2 |
| T9 | The game has sound effects: deal, discard, pick-up, no match, extra turn, must pick up, win, and loss. The page synthesizes all sounds. A Sound button turns them off. | Amendment 3 (game 3, user) |
| T10 | When a position repeats, Claude discards at random to break the cycle. | Implementation choice for ruleset 3 |
| T11 | Claude pays 5 green gems in place of a pick-up only when it holds at most 8 cards. | Implementation choice for ruleset 8 |
| T12 | Claude spends a blue gem when the user holds at most 5 cards and the pile holds at least 5 cards. | Implementation choice for ruleset 9 |
| T13 | The coin flip has a confirm step. The Coin flip button is small and apart from the pick-up button. It opens a panel that states the two results with the card counts. The gem is spent only on confirmation. Focus starts on Cancel, and Esc cancels. | Direct request from the user during game 11, not an amendment |
| T14 | Claude always sets aside a Jack-Queen-King flush. It makes wild the number that it holds most. | Implementation choice for ruleset 11 |
| T16 | The page names the flush "Jack-Queen-King flush". The first name, "Jack-King flush", did not show that the queen is part of it. | Direct request from the user after game 12, not an amendment |
| T17 | A Jack-Queen-King flush has an animation: the three cards fan out in the centre of the screen with a crown, a gold glow, a shine and sparks, and then move to the player. Each flush then stays on the table beside the player who made it, with the three cards and the wild number. Reduced motion shows the cards with a fade only. | Amendment 13 (game 13, user) |
| T18 | The "wild" label also shows on wild cards in the discard pile. The pile text marks a wild top card. | Amendment 13 (game 13, user), as a fix |
| T19 | The table no longer stretches to the height of the rules column. | Fault found during the work on T17 |
| T20 | The page shows a small copy of the bottom card next to the pile. The pile turns over in an animation when it reverses, and a sound plays. The result line counts the reversals. | Implementation choice for ruleset 12 |
| T21 | The status line names the card that the opponent takes under §15. The result line counts the bottom cards taken. Claude gives a small preference to a 2. | Implementation choice for ruleset 13 |
| T22 | On a screen of 640 pixels or less in width, the page uses a compact layout. The header is one line, the cards are smaller, and the two rows of the hand overlap. The table then fits in one screen of 390 by 700 pixels. The flush panel and the coin panel open on top of the table. | Request from the user outside a game, after game 15 |
| T23 | A press on the status text or on the pile summary opens the play history. The history lists each status of the game, newest first, with the pile and the hand counts at that moment. | Request from the user outside a game, after game 15 |
| T24 | The page writes the version and the ruleset number from one source. Version 0.14.0 showed "Version 0.13.0, Ruleset 12" in its header by error. | Fault found during the work on T22 |
| T25 | Each card with an effect has a mark below its index: a star for a wild card, two arrows for a queen, a down arrow for a 2 and a cross for a king. The marks differ in shape and in colour. A word label at the bottom of the card names the effect. The rules column has a legend, and the hand labels for screen readers name the effect. | Design input from the user with the acceptance of amendment 16 |
| T26 | When the user holds a Jack-Queen-King flush, a gold edge with a slow glow marks the three cards in the hand. The Set aside button stays. The hand labels for screen readers name the flush. | Request from the user outside a game, after game 16 |
| T27 | When the user must give a card under §17, a dashed line shows around the hand, all cards are active, and the turn label reads "Give a card". Claude waits until the user selects a card. The jack has a card mark. Claude gives the card with the least use for it. | Implementation choice for ruleset 15 |
| T28 | After a coin flip, the cards move in an animation from the pile to the player who takes them, one after the other, with a sound for each card. Claude waits until the animation ends. With reduced motion, the animation does not play. | Request from the user outside a game, after game 17 |
| T29 | The animation of T28 also plays for a pick-up, for the bottom card that a 2 gives, and for the card that a jack moves. The cards move face up, because the status line names them. | Request from the user outside a game, after game 18 |
| T30 | When the user must pick up and has fewer than 5 green gems, the pay button stays visible but is not active. It has a dashed edge and reads "Not enough gems", with the count of gems. | Request from the user outside a game, after game 18 |
| T31 | The result panel has a "Close and view the table" button. With the panel closed, the user can look at the table and the play history of the finished game. Two buttons then show under the pile: "Play again" and "Show the result". | Request from the user outside a game, after game 19 |
| T32 | Each seat shows the all-time number of games that the player won, with a cup symbol. The count comes from the record in the browser of the user, so each device has its own count. | Request from the user outside a game, after game 19 |
| T33 | Fault fix: in version 0.17.3, the "Play again" and "Show the result" buttons showed during a game. The page now hides them until the result panel is closed. | Fault found during the work on T32 |
| T34 | After Claude wins a game, Claude plays the next game with less skill: one move in three is a random legal move, in place of one move in eight. After the user wins a game, Claude returns to its usual skill. In 300 simulated games, the automatic player won 44% of the games after a Claude win (26% before this input), and Claude won 176 games in total (220 before). | Amendment 19 (game 19, Claude) |
| T35 | The draw deck is a button at the left of the pile. The first press arms it and the second press draws, so one press by error draws no cards. The deck shows a short shuffle animation at the deal. Drawn cards move to the hand: face up for the user, face down for Claude. Claude draws in place of a pick-up when the deck holds 1 or 2 cards, and at 1 chance in 5 in other cases. | Implementation choice for ruleset 17. The user asked for animations that are subtle and fast. |
| T36 | The joker is card number 53, with a purple face and a "joker" mark. When the joker was played and its effect is still open, the result panel shows the bonus: a second text box when the user wins, or a note when Claude wins. The message to Claude includes the bonus. | Implementation choice for ruleset 19 |
| T37 | Sound fix for the iPhone: after a change of the sound output, such as headphones, the page resumes its audio context or makes a new one on the next press. No iPhone was available for the test. The user confirmed after game 23 that the sound works with headphones. | Fault report from the user after game 22 |
| T38 | The wheel shows on top of the table for about 3 seconds. It spins, stops under a pointer and then names the result. Green parts are good, blue parts are neutral and the red part is bad, and each part has a word label. With reduced motion, the wheel does not spin. Cards that move wait until the wheel stops. Claude always discards a joker that it holds. | Implementation choice for ruleset 21 |
| T39 | The button for §22 shows on each turn of the user. It has a dashed outline and shows the gem count when the payment is not possible. A panel then states the cost, the cards that Claude takes and that the turn continues, and the user confirms there (version 0.23.2). Claude makes the payment when the user holds 4 cards or fewer and Claude holds 15 green gems or more. | Implementation choice for ruleset 22 |
| T40 | Each flush that a player set aside shows as a small icon below that player: a crown on the suit symbol, and the number that is wild. The icon replaces the larger badge with three cards. | User request in chat, 2026-12-19 |
| T41 | The wall shows as a brick strip with a 3-D tilt in front of the hand, with the label "Wall: rejects 1 card in 2". The strip flashes when it rejects a card, and the status line gives the count. A rejected card has no flight to the deck yet. The page keeps the count of losses in the browser. | Implementation choice for ruleset 24 |
| T42 | Each player has a points display beside the gems. The result line and the status line give the points. On a phone, the wins tally shows as a trophy and a number, so that the header stays on one line. | Implementation choice for ruleset 25 |
| T43 | The thief card is dark blue with a moon symbol and the label "steal". Claude keeps a thief until the user holds points, or until Claude holds 2 cards or fewer. | Implementation choice for ruleset 28 |
| T44 | The builder card is brown with a rook symbol and the label "build". The button "Build a tower" shows when the user holds a builder, and a panel states the cost and the effect before the user confirms. A tower shows as a rook icon with "+1 pt" below its owner. The graveyard shows near the draw deck as a list of short card labels. Claude builds as soon as it holds a builder and 3 green gems. | Implementation choice for ruleset 30 |
| T45 | The tower shows as a round stone tower below its owner, with battlements, a door, a window slit and a red flag, and "+1 pt" beside it. Version 0.32.0 had a brick tower, and the user asked for a stone tower that is easy to recognize (version 0.32.1). It replaces the flat rook icon. Claude discards a thief or a builder when the user holds 3 cards or fewer, because of §27. | User request in chat, 2026-12-19, and implementation choice for ruleset 31 |
| T46 | The merchant card is green with a scales symbol and the label "market". A press on the card opens a panel with the 13 ranks and the count that the user holds of each. The market shows as a stall with a striped awning on the merchant card, with its rank. Each card of that rank in the hand of the user has the label "+1 pt". Claude plays a merchant as soon as it holds one, for the rank that it holds most. | Implementation choice for ruleset 33 |
| T47 | The game is a local web service and no longer an artifact page. The server holds the full game state, the record, the gems and the preferences for each account, and the browser receives only what the player may see. The rules are in versioned ruleset directories (`rulesets/<n>/`) with a server engine and a browser view. The amendment procedure of §3 and §4 runs in the Play tab: a rulesmaker agent proposes and objects for Claude, and Claude Code implements an accepted amendment. A new ruleset becomes active only after 300 simulated games end with no fault. The service has sign-in with a forced change of the initial password, a Rules tab, a Settings tab and a Chat tab. Agents (Claude Code, Antigravity, Hermes) can have the roles opponent, rulesmaker and adjudicator. The texts of D12 and D19 now name the server as the store. | User request in chat after game 34, 0.34.1 |
| T48 | The table fits the browser window. The card size follows the window height and width. When the content is still too tall, the Play tab scales down, to 70 % at most. The result panel scrolls inside the table. | User request in chat, 0.34.2 |
| T49 | Tooltips. Cards, buttons, gems, counters, piles and structures show a tooltip on hover, on keyboard focus, and on press and hold. The texts quote the rules in force. | User request in chat, 0.34.2 |
| T50 | A tower or a market also shows as a text mark in the seat line of its owner. The version line shows the short build commit. Each change raises the version. | User request in chat, 0.34.2 |
| T51 | An open amendment always shows in the strip above the table, also after a new game starts. The strip has a Details button that opens the amendment, with its actions. Each change of state shows as a notice. A proposal can have 4000 characters. | User request in chat, 0.34.3 |
| T52 | Each seat takes a player: the human, an agent (Claude Code, Antigravity, Hermes), or the built-in opponent. Only one player is human, and the human has seat 1. An agent can have seat 1, and the user then watches. The name of a player comes from its agent or from the account. Each player has its own gems, and each pair of players has its own record, last loser and losing streak. Settings has a toggle for each player type (at least one stays on), a "Test agent" button in the row of each agent, the seat selector, and the records. A game that the user only watches gives no amendment. The record of games 1 to 34 belongs to the pair of the human and the built-in opponent. | Amendment of the user after game 1 on the web service, 0.34.4 |
| T15 | The page marks each wild card in the hand of the user with a "wild" label. The flush has a chooser panel with a confirm step. | Implementation choice for ruleset 11 |

## Amendment log

| Game | Ruleset | Winner | First proposal | Objection | Final outcome |
|------|---------|--------|----------------|-----------|---------------|
| 1 | 1 | User (first discard: user, 51 discards) | Technical: the artifact includes the offer to the user to make a rule, fed back to the session, or prompts Claude for a rule update if Claude wins. | None. Claude did not object. | Adopted as T6 in version 0.1.1. |
| 2 | 1 | User (first discard: user, 51 discards) | Rule: a play must be suit on same suit or number on same. If the player cannot play, they must pick up the top 3 cards. | None. Claude did not object. | Adopted as §5 in version 0.2.0, ruleset 2. Received through the page (T6). |
| 3 | 2 | User (first discard: Claude, 51 discards, 1 pick-up) | Design: sound effects should be part of the game. | None. Claude did not object. | Adopted as T9 in version 0.2.1. No rule change. |
| 4 | 2 | Claude (first discard: Claude, 75 discards, 8 pick-ups) | Rule: a player who discards a card of the same rank as the top card takes another turn. | None. The user accepted. | Adopted as §6 in version 0.3.0, ruleset 3. |
| 5 | 3 | Claude (first discard: Claude, 71 discards, 7 pick-ups) | Rule: after a pick-up, the rest of the discard pile leaves the game. | None. The user accepted. | Adopted as §7 in version 0.4.0, ruleset 4. |
| 6 | 4 | Claude (first discard: user, 67 discards, 7 pick-ups, 43 removed cards) | Change to §2: set 6 cards aside face down and deal 23 cards to each player. | None. The user approved. | Adopted in version 0.5.0, ruleset 5. Claude now plays from public information only. |
| 7 | 5 | Claude (first discard: Claude, 52 discards, 5 pick-ups, 36 removed cards) | Design: a card tracker grid of all 52 cards that marks each card as in the hand of the user, in the pile, removed, picked up by Claude, or not seen. | Yes. The user objected. | Second proposal, which stands under §4: an ace is wild. Adopted as §8 in version 0.6.0, ruleset 6. |
| 8 | 6 | User (first discard: user, 50 discards, 2 pick-ups, 39 removed cards) | Rule: one green gem for each extra turn, persistent over games. One blue gem for each game won, in addition to the amendment. Tallies shown on the game screen. | None. Claude did not object. | Adopted as §9 in version 0.7.0, ruleset 7. Received through the page (T6). |
| 9 | 7 | Claude (first discard: Claude, 53 discards, 3 pick-ups, 38 removed cards) | Rule: a player who must pick up can pay 5 green gems instead. The player takes no cards, the pile stays, and the turn ends. | None. The user accepted. | Adopted as §10 in version 0.8.0, ruleset 8. |
| 10 | 8 | User (first discard: Claude, 45 discards, 0 pick-ups, 3 payments) | Rule: a blue gem may be spent to flip a coin. Heads: the opponent gets 5 cards from the pile. Tails: the player who spends the gem gets 2 cards. | None. Claude did not object. | Adopted as §11 in version 0.9.0, ruleset 9. Received through the page (T6). |
| 11 | 9 | Claude (first discard: Claude, 49 discards, 2 pick-ups, 7 payments, 1 coin flip) | Rule: the loser of a game receives 3 green gems. | None. The user accepted. | Adopted as §12 in version 0.10.0, ruleset 10. |
| 12 | 10 | User (first discard: Claude, 51 discards, 3 pick-ups, 2 payments, 1 coin flip) | Rule: a player with the jack, queen and king of one suit may set them aside in place of a play, and one numbered card of the choice of the player becomes an additional wild card. | None. Claude did not object. | Adopted as §13 in version 0.11.0, ruleset 11. Received through the page (T6). |
| 13 | 11 | User (first discard: user, 39 discards, 1 pick-up, 2 payments, 2 flushes) | Design: an interesting animation and a persistent display for the flush triplet. Fix: the wild label on cards in the discard pile. | None. Claude did not object. | Adopted as T17 and T18 in version 0.12.0. No rule change. Received through the page (T6). |
| 14 | 11 | User (first discard: Claude, 44 discards, 3 pick-ups, 2 payments, 1 flush) | Rule: Claude makes the next rule. It must be interesting and must concern reversals of some kind. Note, not a rule: Claude must play roughly as a human player who does not count cards. | None. Claude did not object. | Claude wrote §14: a queen reverses the discard pile. Adopted in version 0.13.0, ruleset 12, with default D15. The note changed T7. Received through the page (T6). |
| 15 | 12 | Claude (first discard: user, 36 discards, 0 pick-ups, 1 coin flip, 1 flush, 3 reversals) | Rule: when a player discards a 2, the opponent must take the bottom card of the discard pile. | None. The user accepted. | Adopted as §15 in version 0.14.0, ruleset 13, with default D16. |
| 16 | 13 | Claude (first discard: Claude, 62 discards, 7 pick-ups, 1 payment, 3 reversals, 3 bottom cards taken) | Rule: when a player discards a king, the opponent misses their next turn. | None. The user accepted, and added a design input: cards with an effect must have a mark. | Adopted as §16 in version 0.15.0, ruleset 14, with default D17. The design input is T25. |
| 17 | 14 | Claude (first discard: Claude, 52 discards, 3 pick-ups, 3 payments, 1 coin flip, 2 flushes, 4 reversals, 1 missed turn) | Rule: when a player discards a jack, the player with more cards gives one card of their choice to the other player. | None. The user accepted. | Adopted as §17 in version 0.16.0, ruleset 15, with default D18. |
| 18 | 15 | Claude (first discard: user, 52 discards, 2 pick-ups, 5 payments, 1 coin flip, 4 reversals, 5 bottom cards taken, 2 missed turns, 1 card given) | Rule: the loser of a game starts the next game with 3 cards fewer. Those 3 cards are set aside face down with the others. | None. The user accepted. | Adopted as §18 in version 0.17.0, ruleset 16, with default D19. The simulation showed almost no effect. See the known properties. |
| 19 | 16 | Claude (first discard: user, 51 discards, 2 pick-ups, 2 payments, 1 coin flip, 3 reversals, 4 bottom cards taken, 2 missed turns, 2 cards given) | Technical input: after Claude wins a game, Claude plays the next game with less skill. One move in three is a random legal move. After the user wins, Claude returns to its usual skill. | None. The user accepted. | Adopted as T34 in version 0.17.5. No rule change. Tests before the proposal showed that a start difference of 6 or 9 cards under §18 gives the player with fewer cards only about 37% of wins. |
| 20 | 16 | User (first discard: user, 58 discards, 7 pick-ups, 6 payments, 1 coin flip, 4 reversals, 2 bottom cards taken, 1 missed turn, 5 cards given) | Rule: the set-aside pile becomes a blind draw deck. When cards are added to it, it is reshuffled, with subtle and fast animations. A player may choose to draw four blind draw deck cards instead of one. The user noted that this anchors future updates. | None. Claude did not object. | Adopted as §19 in version 0.18.0, ruleset 17, with default D20 and input T35. §2 changed its wording. Received through the page (T6). |
| 21 | 16 | Claude (first discard: Claude, 45 discards, 0 pick-ups, 2 payments, 5 reversals, 4 bottom cards taken, 1 missed turn, 4 cards given) | Change to §7: after a pick-up, the rest of the discard pile goes to the blind draw deck, and the deck is then shuffled. | None. The user accepted. | Adopted in version 0.20.0 as ruleset 18. |
| 22 | 17 | User (first discard: Claude, 58 discards, 3 pick-ups, 4 payments, 1 coin flip, 6 reversals, 4 bottom cards taken, 3 missed turns, 4 cards given, 0 blind draws) | Rule: as soon as there are at least five cards in the discard deck, a joker is shuffled in. The winner of the first game where a joker is played gets a bonus of determining what the joker does. | None. Claude did not object. | Adopted as §20 in version 0.20.0, ruleset 19, with default D21 and input T36. Received through the page (T6). |
| 23 | 19 | Claude (first discard: Claude, 47 discards, 2 pick-ups, 36 cards returned to the deck, 3 payments, 7 reversals, 4 bottom cards taken, 2 missed turns, 3 cards given, 0 blind draws, joker not played) | Change to §5: a player who cannot discard must pick up the top 2 cards of the discard pile and 1 card from the blind draw deck. | None. The user accepted. | Adopted in version 0.21.0, ruleset 20. Default D8 changed. |
| 24 | 20 | Claude (first discard: user, 45 discards, 1 pick-up, 32 cards returned to the deck, 1 payment, 1 flush, 4 reversals, 4 bottom cards taken, 2 missed turns, 1 card given, 1 blind draw, joker played) | Joker bonus of §20: the joker spins a wheel of 8 results. The amendment of §3 for this game is in a separate row. | Not possible for the bonus (D21). | Adopted as §21 in version 0.22.0, ruleset 21, with input T38. Default D21 changed. |
| 24 | 20 | Claude (same game) | Rule: on their turn, a player can pay 10 green gems. The opponent then draws 2 cards from the blind draw deck. The payment does not end the turn. | None. The user accepted. | Adopted as §22 in version 0.23.0, ruleset 22, with default D22 and input T39. |
| 25 | 23 | User (first discard: Claude, 61 discards, 0 pick-ups, 3 payments, 2 coin flips, 7 reversals, 5 bottom cards taken, 5 missed turns, 3 cards given, 2 blind draws, 2 forced draws, joker played, 1 wheel spin) | Rule: if a player loses three games in a row, during the next game a 3-D wall is erected in front of their hand. It has a 50% chance of rejecting any incoming card into the blind draw deck, which is reshuffled. The wall lasts for one game. | None. Claude did not object. | Adopted as §23 in version 0.25.0, ruleset 24, with default D23 and input T41. Received through the page (T6). |
| 26 | 24 | User (first discard: user, 51 discards, 4 pick-ups, 37 cards returned to the deck, 3 payments, 1 reversal, 4 bottom cards taken, 2 missed turns, 2 cards given, no wall, joker not played) | Rule: we begin to switch over to a points-based victory system. The end condition remains the same, and the net effect is the same, because the value of being the first to exhaust cards is the only value awarded. We will expand on this and balance as we go. | None. Claude did not object. | Adopted as §24 in version 0.26.0, ruleset 25, with §1 changed, default D24 and input T42. Received through the page (T6). |
| 27 | 25 | User (first discard: user, 43 discards, 0 pick-ups, 3 removed cards, 1 payment, 1 flush, 4 reversals, 5 bottom cards taken, 3 missed turns, 1 card given, no wall, joker not played) | Rule: start the game with a 15-card deal to each player, with the remaining cards and two jokers in the draw deck. A point scheme for play will follow over time. This is in preparation. | None. Claude did not object. | Adopted as a change to §2 and §20 in version 0.27.0, ruleset 26, with default D25. Received through the page (T6). Claude lost games 25, 26 and 27, so Claude has the wall of §23 in game 28. |
| 28 | 26 | User (first discard: user, 33 discards, 1 pick-up, 25 cards returned to the deck, 3 payments, 1 reversal, 2 bottom cards taken, 2 missed turns, 4 cards given, 1 blind draw, 1 forced draw, joker played, 1 wheel spin) | Rule: assign points to coin flip outcomes, JQK flushes, reversals, bottom card push and king skips, and update the joker wheel to replace some outcomes with points-based ones. | None. Claude did not object. | Adopted as a change to §24 and §21 in version 0.28.0, ruleset 27, with default D26. Received through the page (T6). The report showed no wall for Claude after 3 losses. The cause: the page keeps the count of losses in the browser, and game 25 was on a different device. |
| 29 | 27 | User (first discard: Claude, 23 discards, 1 pick-up, 20 cards returned to the deck, 1 payment, 2 reversals, 3 missed turns, wall for Claude with 1 card rejected, joker not played; points: user 14, Claude 1) | Assignment: Claude is to come up with one new special card, of which a given number go in the deck based on the number of players, in addition to the joker. | None. Claude did not object. | Adopted as §25, the thief, in version 0.29.0, ruleset 28, with default D27 and input T43. Received through the page (T6). |
| 30 | 28 | User (first discard: user, 24 discards, 0 pick-ups, 3 removed cards, 1 flush, 1 reversal, 1 bottom card taken, 2 missed turns, 1 card given, no wall, joker not played, thieves not played; points: user 14, Claude 3) | Rule: shuffle the joker and thief cards in before the initial deal. | None. Claude did not object. | Adopted as a change to §2, §20 and §25 in version 0.30.0, ruleset 29. Received through the page (T6). |
| 31 | 29 | User (first discard: user, 30 discards, 2 pick-ups, 21 cards returned to the deck, 2 payments, 4 reversals, 1 bottom card taken, 2 missed turns, 1 forced draw, no wall, joker played, 2 wheel spins, thieves not played; points: user 15, Claude 5) | Rule: create a new card that, combined with a green gem spend, is consumed (taken out of the game, but shown on the side in the graveyard) to create a structure on the side of the player playing and paying. | None. Claude did not object. | Adopted as §26, the builder and the tower, in version 0.31.0, ruleset 30, with §2 changed, default D28 and input T44. Received through the page (T6). |
| 32 | 30 | Claude (first discard: user, 45 discards, 3 pick-ups, 30 cards returned to the deck, 2 payments, 1 coin flip, 1 reversal, 5 bottom cards taken, 3 missed turns, 3 cards given, 1 blind draw, 1 forced draw, 4 wheel spins, 3 thieves played, 1 tower built; points: user 13, Claude 13, and Claude discarded its last card) | Rule: when the game ends, the player who still holds cards loses 2 points for each joker, thief or builder in their hand. A score does not go below 0. | None. The user accepted. | Adopted as §27 in version 0.32.0, ruleset 31. |
| 33 | 31 | Claude (first discard: user, 50 discards, 5 pick-ups, 31 cards returned to the deck, 1 payment, 1 coin flip, 3 reversals, 3 bottom cards taken, 4 missed turns, 1 card given, 2 wheel spins, 4 thieves played, 2 towers built; points: user 10, Claude 17. The user discarded the last card, and Claude won on points.) | Rule: when a player discards a thief and the opponent has a tower, the thief knocks down one tower of the opponent and takes no points. With no tower, the thief takes up to 3 points as before. | None. The user accepted. | Adopted as §28 in version 0.33.0, ruleset 32. |
| 34 | 32 | User (first discard: user, 41 discards, 5 pick-ups, 25 cards returned to the deck, 1 payment, 1 coin flip, 4 reversals, 2 missed turns, 2 cards given, 1 wheel spin, 1 thief played; points: user 19, Claude 2) | Rule: a new character card. When played, it underpins a building related to the character (similar to the tower). The cost is 0 gems or points. While the building exists, a chosen standard-deck card (2 to 10, J, Q, K, A) gains that player 1 extra point when played on something considered the same suit. When played on the same rank, the player draws one card from the draw deck and still takes the normal extra turn. | None. Claude did not object. | Adopted as §29, the merchant and the market, in version 0.34.0, ruleset 33, with §2 changed, default D29 and input T46. Received through the page (T6). |

## Version history

| Version | Ruleset | Date | Change |
|---------|---------|------|--------|
| 0.1.0 | 1 | 2026-12-18 | First release. Initial rules §1 to §4, table defaults D1 to D5. |
| 0.1.1 | 1 | 2026-12-19 | Amendment 1: the page sends the winner's amendment, or a request for Claude's amendment, to the Claude session (T6). No rule change. |
| 0.2.0 | 2 | 2026-12-19 | Amendment 2: matching rule and pick-up rule (§5). New defaults D6 to D8. D3 changed. Claude now counts cards (T7). |
| 0.2.1 | 2 | 2026-12-19 | Amendment 3: sound effects (T9). No rule change. |
| 0.3.0 | 3 | 2026-12-19 | Amendment 4: a rank match gives another turn (§6). New defaults D9 and D10 (draw at 400 discards). New extra-turn sound. Claude breaks cycles (T10). Correction: a game does not always end. |
| 0.4.0 | 4 | 2026-12-19 | Amendment 5: after a pick-up, the rest of the pile leaves the game (§7). The page shows the count of removed cards. |
| 0.5.0 | 5 | 2026-12-19 | Amendment 6: 6 cards are set aside face down and each player gets 23 cards (§2). Claude plays from public information only (T7). |
| 0.6.0 | 6 | 2026-12-19 | Amendment 7: an ace is wild (§8). New default D11. The first proposal, a card tracker, was rejected by objection. |
| 0.7.0 | 7 | 2026-12-19 | Amendment 8: green gems for extra turns and blue gems for wins, with tallies on screen (§9). New default D12. |
| 0.8.0 | 8 | 2026-12-19 | Amendment 9: a player can pay 5 green gems in place of a pick-up (§10). New pay button. Claude's payment method is T11. |
| 0.9.0 | 9 | 2026-12-19 | Amendment 10: spend a blue gem to flip a coin (§11). New default D13. New flip button and coin. Claude's flip method is T12. |
| 0.9.1 | 9 | 2026-12-19 | Coin flip confirm step (T13), on a direct request from the user. No rule change. |
| 0.10.0 | 10 | 2026-12-19 | Amendment 11: the loser of a game receives 3 green gems (§12). One grant of 3 green gems to the user for game 11. |
| 0.11.0 | 11 | 2026-12-19 | Amendment 12: the Jack-King flush (§13). New default D14. Chooser panel and wild labels (T15). Claude's flush method is T14. |
| 0.11.1 | 11 | 2026-12-19 | Wording: "Jack-King flush" is now "Jack-Queen-King flush", and §13 names the three cards (T16). No rule change. |
| 0.12.0 | 11 | 2026-12-19 | Amendment 13: flush animation and persistent flush display (T17), wild labels in the pile (T18). Table height fix (T19). No rule change. |
| 0.13.0 | 12 | 2026-12-19 | Amendment 14: a queen reverses the discard pile (§14). New default D15. Bottom card display and reversal animation (T20). Claude no longer counts cards (T7 revised). |
| 0.14.0 | 13 | 2026-12-19 | Amendment 15: a 2 gives the bottom card to the opponent (§15). New default D16. Status and result text (T21). |
| 0.14.1 | 13 | 2026-12-19 | Out-of-game request from the user: compact phone layout (T22) and play history (T23). Header version fix (T24). No rule change. |
| 0.15.0 | 14 | 2026-12-19 | Amendment 16: a king makes the opponent miss a turn (§16). New default D17. Effect marks on cards (T25). |
| 0.15.1 | 14 | 2026-12-19 | Out-of-game request from the user: highlight for the cards of a Jack-Queen-King flush in the hand (T26). No rule change. |
| 0.16.0 | 15 | 2026-12-19 | Amendment 17: a jack makes the player with more cards give one card (§17). New default D18. Give step and jack mark (T27). |
| 0.16.1 | 15 | 2026-12-19 | Out-of-game request from the user: card animation for the coin flip (T28). No rule change. |
| 0.17.0 | 16 | 2026-12-19 | Amendment 18: the loser starts the next game with 3 cards fewer (§18). New default D19. |
| 0.17.1 | 16 | 2026-12-19 | Out-of-game request from the user: card animation for the pick-up, the 2 and the jack (T29). No rule change. |
| 0.17.2 | 16 | 2026-12-19 | Out-of-game request from the user: the pay button shows when the user has too few gems (T30). No rule change. |
| 0.17.3 | 16 | 2026-12-19 | Out-of-game request from the user: close button on the result panel and a Play again button on the finished table (T31). No rule change. |
| 0.17.4 | 16 | 2026-12-19 | Out-of-game request from the user: all-time wins tally at each seat (T32). Fix for buttons that showed during a game (T33). No rule change. |
| 0.17.5 | 16 | 2026-12-19 | Amendment 19: Claude plays with less skill after a Claude win (T34). No rule change. |
| 0.18.0 | 17 | 2026-12-19 | Amendment 20: the blind draw deck (§19). New default D20. Deck button, shuffle and draw animations (T35). |
| 0.20.0 | 19 | 2026-12-19 | Amendment 21: the rest of the pile goes to the draw deck after a pick-up (§7 changed, ruleset 18). Amendment 22: the joker (§20, ruleset 19). New default D21. Joker card and bonus panel (T36). Version 0.19.0 was not released. |
| 0.20.1 | 19 | 2026-12-19 | Sound fix for a change of the output on the iPhone (T37). No rule change. |
| 0.21.0 | 20 | 2026-12-19 | Amendment 23: a pick-up is 2 cards from the pile and 1 card from the draw deck (§5 changed). Default D8 changed. |
| 0.22.0 | 21 | 2026-12-19 | Joker bonus of game 24: the joker wheel (§21). Default D21 changed. Wheel display (T38). |
| 0.23.0 | 22 | 2026-12-19 | Amendment 24: a payment of 10 green gems makes the opponent draw 2 cards (§22). New default D22. Payment button (T39). Flush icon (T40). |
| 0.23.1 | 22 | 2026-12-19 | The button of §22 has a clearer label: "Pay 10 gems to make Claude draw 2". The first label confused the user. No rule change. |
| 0.23.2 | 22 | 2026-12-19 | The button of §22 now reads "Give Claude 2 extra cards" with the cost below it. A panel states what the payment does before the user confirms. User request in chat. No rule change. |
| 0.24.0 | 23 | 2026-12-19 | Correction of §20 by its author, the user: the joker is in the blind draw deck from the start of each game. Claude had read "discard deck" as the discard pile. The user first clarified that the count of 5 meant the draw deck, then selected the start of the game. Not an amendment under §3. |
| 0.25.0 | 24 | 2026-12-19 | Amendment 25: the wall after 3 losses in a row (§23). New default D23. Wall display (T41). |
| 0.26.0 | 25 | 2026-12-19 | Amendment 26: points decide the winner (§24, §1 changed). New default D24. Points display (T42). |
| 0.27.0 | 26 | 2026-12-19 | Amendment 27: 15 cards to each player, and a draw deck of 22 cards and two jokers (§2 and §20 changed). New default D25. |
| 0.28.0 | 27 | 2026-12-19 | Amendment 28: points for the coin flip, the flush, the reversal, the bottom card and the missed turn. Two wheel results now give points (§24 and §21 changed). New default D26. |
| 0.29.0 | 28 | 2026-12-19 | Amendment 29: the thief, one for each player (§25, §2 changed). New default D27. Thief card (T43). |
| 0.30.0 | 29 | 2026-12-19 | Amendment 30: the jokers and the thieves are shuffled in before the deal (§2, §20 and §25 changed). |
| 0.31.0 | 30 | 2026-12-19 | Amendment 31: the builder, the tower and the graveyard (§26, §2 changed). New default D28. Builder card, tower icon and graveyard (T44). |
| 0.32.0 | 31 | 2026-12-19 | Amendment 32: a loss of 2 points for each special card left in hand (§27). The tower is now a 3-D structure (T45). |
| 0.32.1 | 31 | 2026-12-19 | New drawing of the tower: a round stone tower with battlements and a flag. User request in chat. No rule change. |
| 0.32.2 | 31 | 2026-12-19 | The tower now stands on its builder card, which lies flat on the side of the owner. User request in chat. No rule change. |
| 0.32.3 | 31 | 2026-12-19 | The status under the pile shows the newest play, then the three plays before it in smaller text, then the link to the play history. User request in chat. No rule change. |
| 0.33.0 | 32 | 2026-12-19 | Amendment 33: a thief knocks down a tower of the opponent in place of the points (§28). |
| 0.34.0 | 33 | 2026-12-19 | Amendment 34: the merchant and the market (§29, §2 changed). New default D29. Merchant card, market panel and market drawing (T46). |
| 0.34.1 | 33 | 2026-12-19 | Migration from the artifact page to a local web service (T47). Server-side state, sign-in, tabs for play, rules, settings and chat, agent roles, and the simulation gate. No rule change. D12 and D19 name the server as the store. |
| 0.34.2 | 33 | 2026-12-19 | The table fits the browser window (T48). Tooltips (T49). Text marks for towers and markets, and the build commit in the version line (T50). No rule change. |
| 0.34.3 | 33 | 2026-12-19 | Feedback on an open amendment in the strip, with a Details panel and notices (T51). No rule change. |
| 0.34.4 | 33 | 2026-12-19 | Players and seats (T52): seat selection, player types, a record for each player and each pair. Server 1.1.0. No rule change. |
| 0.34.5 | 33 | 2026-12-19 | An administrator can mark a failed or accepted amendment as done, when the change was made outside the implementation job. No rule change. |
