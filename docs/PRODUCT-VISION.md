# Merkado product vision

This document records the product ideas developed before and alongside the
implementation. It describes the intended direction of Merkado, not a promise
that every capability exists today. For implemented behavior and known gaps,
see the [roadmap](../ROADMAP.md) and the
[staging handover](STAGING-HANDOVER-2026-12-01.md).

## 1. General concept

Merkado is a platform for popular, collaborative and community-based economic
activity. It aims to help people, independent workers, entrepreneurs and small
businesses exchange goods and services.

Its central combination is geographic proximity, community trust and active
circulation of offers and needs. The project starts in Mar del Plata, with the
possibility of expanding to other territories.

Original premise: **«El verdadero libre mercado es el popular»** ("The true
free market is the popular one").

### Usability and inclusive design

Usability, ergonomics and minimalism are product-wide design requirements.
Merkado should work for people with different levels of digital experience,
including people who do not consider themselves technically skilled. Each
screen should make it easy to understand where someone is, what they can do,
what just happened and how to continue or return. Prefer everyday language,
consistent and visible actions, decisions grouped by task, and secondary
options revealed when they are needed. Keep interaction effort low without
removing necessary instructions, privacy information, status feedback or ways
to recover from errors. The [UX/UI standard](ux-ui/UX-UI-STANDARD.md) defines
the practical interface and accessibility criteria for applying these
principles.

## 2. Listings and geolocation

Members should be able to publish:

- New and used goods.
- Professional services and trades.
- Handmade goods and small-business products.
- Goods available for barter.
- Requests for goods or services.

Listings are intended to appear on a map at an approximate location spanning a
few city blocks, without exposing a member's exact home address. Search should
support categories, keywords, distance and exchange mode: money, barter or
both.

The current implementation supports published goods and services, prices and
barter descriptions, map search and approximate public positions. Members can
also publish private goods/service needs, declare capacities and save interests
for new offers. These records specify cash, barter or either; deterministic
matching only connects compatible modes. Older records default to either mode.
Service publishers can add an optional free-form note about how or when the
service is provided; structured service modes and schedules are still
undefined.

## 3. Native barter

Barter is intended to be a first-class transaction flow, rather than only text
in a listing. An interested member should be able to choose one of their own
listings as an offer. The resulting negotiation should bring together:

- The original listing and the offered listing.
- A private conversation between both parties.
- Accept, reject and counter-offer actions.
- Confirmation of the exchange and a later rating.

This flow structures offers, counteroffers, negotiation messages and bilateral
completion confirmation, with an auditable transaction history. Offer,
acceptance, rejection, cancellation and each completion confirmation record the
acting member and timestamp. Members can choose one of their own published
listings as the offer. Accepting an exchange reserves each one-time listing in
the agreed pair; cancellation releases those reservations. After both members
confirm completion, one-time listings are marked sold and removed from public
discovery, while ongoing listings remain available. Existing accepted
exchanges from before this integration can finish only while their listings
remain available and no competing accepted exchange exists. Post-transaction
ratings and reputation remain future work. `/exchanges` redirects to Messages
for negotiation; the private `/my-transactions` view now provides a paginated
history of cash sales, service fulfillments and barters for both participants.
It does not yet support reciprocal ratings.

### Closing a sale, service or barter

A conversation tied to a listing provides a way to record cash sales or service
fulfillment: the seller reports the outcome, and the buyer confirms it or says
it did not happen. Barter follows its own proposal flow and completes only
after both members confirm. A chat message alone does not change listing or
transaction state.

The close action must also handle what remains available to the community:

- A one-off good with one unit can be marked sold and removed from active
  public results without deleting its history.
- A service or a repeatable offer can remain published and available for new
  clients after one transaction closes.
- Quantity, replenishable goods, partial fulfillment and corrections to an
  accidental close still need an explicit policy and state model. The platform
  should not assume every good is unique or every service is indefinitely
  available.

Both buyer and seller can see cash/service closures and barters in a private,
paginated **My transactions** history, with a link back to the conversation.
Once completion is verified, each participant could rate the other once for
that transaction. Eligibility, visibility, moderation, retention and abuse
controls for ratings must be designed before public reputation is shown.
Reciprocal ratings remain unimplemented. Verified transaction events can
inform future Karma, but its issuance and benefits remain separate product
decisions.

## 4. Direct and reverse push

Merkado aims to actively mobilize its community, beyond waiting for a member to
search a catalogue.

### Reverse push: ask the network

A member could state a need, for example, "I need 50 tea sandwiches for
Saturday." Merkado would identify people with related listings in a relevant
geographic area and notify them. It could eventually include members who have
declared relevant capabilities even if they have no active listing.

### Direct push: offer to the network

A member could actively circulate an offer as well as leave it in the
catalogue, for example, "I have a second washing machine to sell or trade."
The offer could reach community members who are not searching at that moment
but may be interested or know someone who is.

Both mechanisms should respect notification preferences, geographic reach and
frequency limits to avoid overwhelming people. The current in-app mechanism
matches new needs to opted-in members' existing listings and capacities, and
can deliver new published offers to members with private, explicit interests.
Members can also opt into broader community offers, choose a 1–50 km reach,
and receive new listings near map centers they saved for a city without
creating a matching interest. Both offer paths honor member blocks and share a
rolling daily delivery cap; matching is deterministic, deduplicated and
synchronous in the app. Members control separate opt-ins, and notices retain
whether an active interest, community preference or both caused the match.
Exact member map centers remain private. Category-specific community reach,
background delivery, external channels and semantic matching remain future
work. Fan-out locks and rechecks preferences so a concurrent opt-out cannot
recreate an undelivered notice after the member switches it off.

## 5. Identity, trust and community

An earlier growth concept proposed progressive membership through cascading
invitations:

- A limited number of invitations per member.
- A record of who invited whom.
- A waiting list and invitation tokens.
- Progressive trust levels.
- Identity verification using national identity documents to limit duplicate
  accounts.
- Reputation based on completed transactions.

The aim is organic growth through recommendations and trusted relationships.
The current project has operator-managed single-use invitations, but not
member-issued invitations, invitation relationships/quotas, identity
verification or transaction reputation. Identity document handling would
require a separate privacy, security and legal design before implementation.

## 6. Karma

Karma is envisioned as recognition for positive community participation. It
could be earned through successful transactions, completed exchanges and
ratings. A future transaction history should supply auditable events for this
calculation; a conversation or an unconfirmed seller signal alone should not
award Karma.

In discussions during 2025, the original community-currency idea evolved
toward benefits granted by the platform. Karma might unlock discounts,
additional features or other ecosystem benefits without necessarily becoming
a currency transferable between members. Issuance, spending, expiry and abuse
prevention rules remain to be designed. Karma is not currently implemented;
completed exchanges are recorded but do not grant points or benefits.

## 7. Classification and semantic intelligence

Listings may belong to multiple categories and have visible tags. Internal
"shadow tags" were also proposed to improve classification, audience matching
and discovery without displaying every classification to members.

Artificial intelligence could later interpret offers and requests semantically
and improve matching without relying only on rigid categories. The web category
catalogue is now stored per instance and text search runs in the API. Listings
have one configured category and visible tags; those tags participate in
deterministic need and interest matching. Multiple category assignments,
private shadow tags and semantic matching are not implemented.

## 8. WhatsApp integration

WhatsApp is intended as a complement to Merkado, not a replacement. A bot could
let members browse goods and services, receive notifications, express needs
and reach listings without continually opening the app. No WhatsApp bot or
integration is currently implemented.

## 9. Territorial identity

Participating businesses and makers could use physical identity materials,
such as stickers, credentials or membership badges. This would extend
Merkado's identity into local streets and strengthen recognition of the
community. The program and its assets remain future work.

## 10. Economic sustainability

The initial model proposes free access to essential features, with a possible
later move toward freemium. Options considered include:

- Featured listings.
- Memberships and premium features.
- Logistics services.
- Payment integrations.
- Transaction guarantees.
- Commercial partnerships.

Traditional advertising is not a priority for the initial stage. No paid plan,
payment integration, logistics service or transaction guarantee is currently
implemented.

## 11. Strategic difference

Merkado does not aim to be only a catalogue of goods and services or another
Facebook Marketplace. It aims to become an active community economic network
that connects offers and needs, supports exchange, builds trust and creates
economic opportunities within a territory.

A traditional marketplace waits for someone to search for what another person
has posted. Merkado's longer-term ambition is to mobilize its community and
help create that encounter.
