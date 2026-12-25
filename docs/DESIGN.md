# How Horizon looks

The web app and the mobile app follow this guide, so they feel like one product.

## The idea

Every main screen opens under a sky that follows the time of day. The content sits on a clean white sheet below it, with thin lines between posts instead of boxes. Each person also has a sky of their own, always the same one, for their avatar and the top of their profile.

## The screens

This is how every screen looks when it is finished. The pictures come from our prototype, and the people in them are made up.

- **Before you build a screen, open its picture.** When you are done, put your screen next to it and compare.
- All pictures are in [docs/screens](screens), so you can also open them in your editor.
- The pictures don't show connection requests, older posts and profile photos. Give those the same look.

### Web app

| Sign in | Sign up |
|---|---|
| <img src="screens/web-sign-in.png" width="420" alt="The sky and the campus fill the page, with the sign-in form on a white card"> | <img src="screens/web-sign-up.png" width="420" alt="The same page with three roles to choose from, and the field that belongs to the chosen role"> |
| **Feed** | **Feed on a small screen** |
| <img src="screens/web-feed.png" width="420" alt="The feed on a white sheet: a field to write a post, posts, shared posts, and my connections on the right"> | <img src="screens/web-small-screen.png" width="190" alt="The feed in one column, with Feed, People and Profile at the bottom"> |
| **Comments, under a post** | **Share a post** |
| <img src="screens/web-comments.png" width="420" alt="A post with three comments and a field to write one"> | <img src="screens/web-share.png" width="420" alt="A dialog with room for a few words and the post that will be shared"> |
| **People, while searching** | **Someone’s profile** |
| <img src="screens/web-people.png" width="420" alt="Three people who match the search, with the buttons Connected and Connect"> | <img src="screens/web-profile.png" width="420" alt="The profile under this person’s own sky, with their posts below"> |
| **My profile** | **Edit my profile** |
| <img src="screens/web-my-profile.png" width="420" alt="The same page for my own profile, with the button Edit profile and my email"> | <img src="screens/web-edit-profile.png" width="420" alt="A dialog with my name, my major and a text about me"> |

### Mobile app

| Sign in | Sign up | Feed | A post and its comments |
|---|---|---|---|
| <img src="screens/mobile-sign-in.png" width="190" alt="The sky with the campus, and the sign-in form on the white sheet below"> | <img src="screens/mobile-sign-up.png" width="190" alt="Three roles to choose from, and the field that belongs to the chosen role"> | <img src="screens/mobile-feed.png" width="190" alt="The feed, with Feed, People and Profile at the bottom"> | <img src="screens/mobile-post.png" width="190" alt="One post with three comments and a field to write one"> |
| **New post** | **Share a post** | **People, while searching** | **Someone’s profile** |
| <img src="screens/mobile-new-post.png" width="190" alt="A screen to write a post, with the button Post at the bottom"> | <img src="screens/mobile-share.png" width="190" alt="Room for a few words above the post that will be shared"> | <img src="screens/mobile-people.png" width="190" alt="Three people who match the search, two connected and one with the button Connect"> | <img src="screens/mobile-profile.png" width="190" alt="The profile under this person’s own sky, with their posts below"> |
| **My profile** | **Edit my profile** | | |
| <img src="screens/mobile-my-profile.png" width="190" alt="My own profile, with the buttons Edit profile and Sign out"> | <img src="screens/mobile-edit-profile.png" width="190" alt="A screen with my name, my major and a text about me"> | | |

## Colors

| Name | Color | Use it for |
|---|---|---|
| ink | `#101b33` | text |
| slate | `#55617a` | less important text |
| line | `#e4e9f2` | thin lines |
| edge | `#8792a8` | the border of a field |
| ground | `#f1f4fa` | the page behind the sheet |
| paper | `#ffffff` | the sheet |
| cobalt | `#2457c5` | buttons, links and everything you can press |
| cobalt soft | `#e8effd` | the background of a second button |
| heart | `#d92f47` | likes, and nothing else |
| error | `#b3261e` | error messages |

## The eight skies

`top`, `mid` and `low` make the gradient from top to bottom. White text is easy to read on `top`. An avatar shows the person's initials in `deep` on `pale`.

| | Around | top | mid | low | pale | deep |
|---|---|---|---|---|---|---|
| 0 | 00:00 | `#0b1130` | `#1b2559` | `#3b4b93` | `#d8def6` | `#27306f` |
| 1 | 03:00 | `#071c2b` | `#0f4350` | `#2f8079` | `#cdebe6` | `#11534f` |
| 2 | 06:00 | `#33418f` | `#85609f` | `#ffb48a` | `#ffdccb` | `#8f3420` |
| 3 | 09:00 | `#1c55bd` | `#3a7ddb` | `#bfe0ff` | `#cfe5ff` | `#1c4e96` |
| 4 | 12:00 | `#0f659f` | `#1f86bd` | `#b5eaf4` | `#c9f0f7` | `#0e5a6e` |
| 5 | 15:00 | `#2866b0` | `#4d86c4` | `#ffe0a0` | `#ffe9b8` | `#7a5200` |
| 6 | 18:00 | `#472d80` | `#a8447f` | `#ff9e6b` | `#ffd6de` | `#8c2148` |
| 7 | 21:00 | `#1a1650` | `#46298a` | `#9a62c4` | `#e4d8ff` | `#4d2f95` |

![The top of the feed under each of the eight skies, from midnight to 21:00](screens/skies.png)

- **The sky of the moment** is the one closest to the time of day.
- **A person's sky** comes from their id, so both apps pick the same one: start with `hash = 0`, then for each character of the id do `hash = (hash * 31 + its character code) >>> 0`. The sky is `hash % 8`.

## Text, shapes and icons

- Font: [Lexend](https://fonts.google.com/specimen/Lexend). Titles 23 px and semi-bold, posts 17 to 18 px, small text 14 px at least.
- Buttons are fully round and 42 px high or more. Fields are 48 px high, with 12 px corners.
- Avatars are round, with one or two initials.
- Icons come from [Lucide](https://lucide.dev), always from this one set.

## Words

- Short and plain. A button says what it does: "Post", "Connect", "Save changes".
- An error says what happened and what to do next: "The feed did not load. Try again."
- An empty screen says how to fill it: "Search for a classmate, a teacher or an office by name."

## For everyone

- Text has a contrast of at least 4.5 to 1 with its background.
- Everything you can press is at least 44 px high on the phone, and has a name for screen readers.
- The web app works with the keyboard alone, and you can always see where you are.
