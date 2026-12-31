# 🍕 Hungry Bar — Website, Ordering App, POS & Back-office

One system for **Hungry Bar, 47A, Anagarika Dharmapala Mawatha, Dehiwala** ("HungryBar Dehiwala" on Google Maps):

| Area | URL | Who |
|---|---|---|
| Customer website + ordering app (installable on phones) | `/`, `/menu`, `/build`, `/checkout`, `/order/…`, `/account` | Customers |
| Dine-in QR ordering | `/t/<table-code>` (printed QR per table) | Customers at tables |
| POS (Android tablet + Bluetooth printer) | `/pos` | Owner, manager, cashier |
| Kitchen display | `/kitchen` | Kitchen (any screen/TV) |
| Kitchen recipe book (SOP sheets) | `/kitchen/sop` | Kitchen, cashier, manager, owner |
| TV menu boards (3 TVs above the counter) | `/tv` (setup), `/tv/1`, `/tv/2`, `/tv/3` | Customers in the shop |
| Rider app | `/rider` | Delivery riders |
| Admin back-office | `/admin` | Owner, manager |
| Staff login (PIN pad) | `/staff/login` | Everyone on staff |

---

## What's inside

### Customer website & app (mobile first, installable)
- **Big-chain layout in Hungry Bar colours.**
  - **Header:** menu drawer, logo, a **delivery/pickup + time selector**, the **Hungry Rewards** badge, and Sign Up.
  - **Homepage:** a sliding banner carousel, "Explore Our Menu" category tiles, Hungry Deals, Our Favourites, bestsellers, a rewards band and an install-the-app band.
- **Ordering starts with delivery or pickup.** Customers choose their area first (free around Dehiwala) or pickup, then "as soon as possible" or a scheduled time. Everything is open **2pm–midnight** (breakfast hours coming soon). Outside those hours customers can still schedule.
- **Menu page.**
  - Search box, category tabs and filter chips (Veg / Non Veg / Bestsellers / Chicken / Beef / My Favourites).
  - Product cards with photo, ♥ favourite, **Customise**, veg/non-veg mark, serves, **size and crust choices**, price and **Add To Cart**.
  - A live **cart sidebar** on desktop and a "View cart" bar on phones.
- **"Customise Your Style" popup.**
  - Change the size and crust.
  - Included toppings and extra toppings, each with a **None / Regular / Extra / Triple** stepper.
  - A **live drawing of the pizza** that changes with every tap, next to the photo.
  - Also covers **Build Your Own** and Detroit squares.
- **Build your own juice, mini sub and sandwich** (and **Customise** on every juice, sub and sandwich on the menu). Same live builder screen as the pizza, with a realistic picture that changes with every tap.
  - **Juice:** up to **3 fruits share one glass** (tap a fruit again for more of it: 2 mango + 1 pineapple = ⅔ + ⅓ of the glass), sweetness (every juice starts with **no sugar**; less / normal / extra sweet are free choices), ice, and extras (mint, lime squeeze, soda top-up, **whey protein scoop**, cashew crumble). A glass is the item's price plus the fruits' price difference, averaged by their share of the glass and rounded to Rs 10.
  - **Two cup sizes:** juices come in **Regular 350 ml** and **Large 450 ml**. A Large uses 1.3× the fruit and sugar (set per size in Admin → Menu → the item: *Size × (fruit, sugar)*); stock, nutrition and the recipe sheet follow the size. Fruit top-ups cost the same on both sizes.
  - **Mini sub & sandwich:** toasted or soft bread, sauces, meats, cheese and veggies, each None / Regular / Extra. A build-your-own needs at least one filling.
  - **Real orders:** prices are checked again on the server, stock is deducted for exactly what was chosen (each fruit by its share of the glass), and nutrition and allergens follow the choices.
  - Change the choices, amounts and prices in **Admin → Builders & recipes**. Any juice, sub or sandwich can be made customisable in its product page (**Customers can change it**). Recipe lines that match a choice (Mango 170 g) become what it comes with.
- **Add-ons on drinks and gym food.** Items whose category has add-ons show them as tick chips on the card (e.g. **+ Whey scoop Rs 500**, **+ Milk protein boost Rs 250** on shakes, iced coffee and protein shakes; **+ Extra chicken**, **+ Boiled egg** on gym food; a free **+ Add sugar** on Lime Juice and Kuwwath). The price, calories and protein update as they're ticked; stock is deducted for them. On the POS each add-on is its own button under the item.
- **Hungry Deals (combos).** Customers pick each item in the deal, and pricier picks show a small top-up. The deal price is never more than ordering separately.
- **Cart.** Edit items, apply a coupon, **use points to claim free rewards**, and see delivery fees.
- **Checkout.**
  - Sign in with a phone code.
  - Saved addresses and "pin my exact location".
  - Cash on delivery or pickup, or PayHere card / eZ Cash.
  - **Who delivers?** Our own rider, **PickMe Flash** or **Uber**, each with its price for the customer's pinned location (see *Uber & PickMe Flash delivery* below).
  - The comeback discount, coupon, delivery and "You'll earn N points + 1 stamp" are shown before paying.
  - On phones the total and **Place order** stay pinned at the bottom of the screen. If something is missing, the button says what (for example "👉 Add your house number and street") and jumps to it, instead of doing nothing.
  - The 6-digit login code submits by itself once it's typed (or pasted from the SMS).
  - **iPhone:** the app added to the Home Screen keeps its own login, separate from Safari, so customers sign in once more inside the app.
- **Order tracking like a delivery app.** A live timeline: Order placed → Accepted → Preparing → Ready (or "Ready for pickup") → Rider picked up (our rider / PickMe / Uber) → On the way → Delivered, each with its time. **Push notifications** to the phone for every step. For Uber/PickMe orders the restaurant can add the rider's tracking link ("Track your rider"), and the customer can tap **"Yes, I got it"** when the food arrives.
- **Review pop-up.** When an order is completed the tracking page (and the next visit to the site, for 3 days) asks "How was it?": 1–5 stars, quick tags (Hot & fresh, Fast, Cold, Late…) and a comment. 5★ reviews get a "Share on Google" button; 1–3★ reviews alert the admin.
- **My account:** orders with reorder and track, points history and expiry, profile (birthday and anniversary can be set once), saved addresses, favourites.
- **Hungry Rewards page:** stamp card on top, then a points strip, how points work, perks and the rewards menu, with progress bars once signed in.
- **Fast on phones.** Every tap shows at once (the button dims and a thin orange bar runs along the top), and pages show a loading outline instead of freezing. The app runs next to the database in Sydney, and the menu is kept in memory for 20 seconds, so menu or price changes can take up to 20 seconds to show.
- **Pizza builder (phone-first, realistic).** Full-screen on phones, a two-column window on computers. Used for "Build your own" and for "Customise" on any of our pizzas.
  - **Top:** back, the pizza's name, size buttons (7" · 9" · 12", or DT for Detroit boxes) and **Start over**.
  - **Middle:** a realistic, live picture of the pizza. Sauce is ladled on in a spiral, mozzarella melts with golden spots, and each topping drops onto the pie with a shadow. One portion is drawn the way it's served: it covers about 3/4 of the pizza (meats about 72%, mozzarella about 80%, vegetables about 45%, as thin strips and rings look full sooner and shouldn't hide the meat), and meat sits mostly on top. Extra/Triple adds 75% more pieces each, a bigger size shows a bigger pie, thin crust has a thinner rim, and Detroit boxes get crispy cheese edges with two stripes of sauce on top. Pizzas with a photo have a **Live / Photo** switch.
  - **Bottom:** steps (Crust · Sauce · Cheese · Meats · Veggies · Extras · Finish) with a count of what's chosen. Each topping is a round picture with its price.
    - Tap once to add it (Regular).
    - Tap again for more (Extra, Triple).
    - **–** takes one portion off.
    - The bar above the steps sets the amount exactly: None · Regular · Extra · Triple, or scoops for sauce.
  - **Finish** step: the note for the kitchen, a summary of the pizza, protein suggestions, the full nutrition facts, and allergens.
  - Calories and protein per person sit on top of the pizza and change as you add toppings. Tapping a topping shows how much protein a portion adds; the Meats step names the one with the most.
  - **Add to order** stays pinned at the bottom with the live price and quantity. The cart shows the same realistic picture.
  - Admin → Pizza builder: each topping has a picture type (pepperoni, chicken, beef, sausage, prawn, peppers, capsicum, onion, tomato, paneer, olive, mushroom, jalapeño, chilli, corn, pineapple, basil). Sauces and cheeses take their colour from the name: BBQ, pesto, garlic/white, peri-peri and curry sauces; cheddar, parmesan, feta/paneer cheeses.
- **Nutrition & protein.** Every pizza, sub, sandwich, side and drink shows calories, protein, carbs, fat, fibre, sugars and sodium, worked out from the recipe grams × standard food values per ingredient (`src/lib/nutrition.ts`). Pizzas are shown per person (a 9 inch pizza, which serves two, ÷ 2) or whole.
  - Menu cards: kcal and protein, a **High protein** badge (20%+ of the energy from protein and 15 g+ a serving) and a **Nutrition** pop-up with "what's good in it" lines per ingredient.
  - Menu filter **High protein** (`/menu?f=protein`) and a full guide at `/nutrition`, sortable by most protein, protein per kcal or lightest.
  - **Protein boosts**: the pop-up, the builder and the cart suggest the topping that adds the most protein (with grams and price, one tap to add), or a high-protein item.
  - Admin → Stock → **Nutrition**: check every ingredient's values and type your supplier's label numbers where they differ. An ingredient with no values hides nutrition on the items that use it.
- **Charity is private (accounts only, Dec 2026).** Customers never see it: no charity page, no amounts on the menu, builder, cart, tracking page, My account, homepage or TV screens. Old `/charity` links go to the home page. The amounts are still set aside on every order for the owner's own books:

  | What | Rs per item |
  |---|---|
  | 7 inch pizza | 50 |
  | 9 inch pizza | 70 |
  | 12 inch pizza | 100 |
  | Fresh juices | 20 |
  | Subs & sandwiches | 10 |
  | Everything else | 3.8% of the price, to the nearest Rs 5, at least Rs 5 |
  | Deals & combos | the amounts of the items inside, added up |

  The rule is in Admin → Settings → **Charity (accounts only)**: the name in your accounts, who it supports (your own note), the % for everything else and a flat amount per menu section. New items and price changes in the menu editor fill in the amount by it; "Apply the rule to every item now" updates the whole menu. Pizza sizes keep their own amounts (Menu → Pizza sizes). What was set aside and what was paid out are in Sectors & money and Reports → Royalty & charity.
- **Homepage:** the banners carry a small line about the nutrition info.
- **Share link for the builder:** `hungrybar.lk/build` opens "Build your own pizza" straight away (good for the Instagram bio).
- **Installable app (PWA).** "Install app" on Android, Add-to-Home-Screen steps on iPhone, an offline page, and app shortcuts.
- **Info pages:** store info and delivery areas, help/FAQ (halal, allergens, contact), about, terms, privacy, and table QR ordering.

### Hungry Rewards (points)
- **Earning.** Customers earn **1 point per Rs. 10**. Points are credited when the order is **completed** and **expire after 6 months** (oldest spent first).
- **Bonuses.**
  - **100 bonus points** after the first order.
  - **200 points a week before a birthday or anniversary**, valid for 30 days.
- **Rewards menu**, edited in admin:

  | Reward | Points |
  |---|---|
  | Garlic bread | 150 |
  | Mint mojito | 600 |
  | Mini sub | 700 |
  | 7 inch margherita | 1,000 |
  | 9 inch margherita | 1,650 |

  (The Detroit margherita reward, 850 points, is switched off while Detroit squares are off the menu.)

- **Works at the counter too.** The POS looks the customer up by phone, shows their points and claims rewards.
- **Cancelling** gives back the points that were spent and takes back the points that were earned.
- A daily job (a Cloudflare scheduled trigger, 6:00 am Sri Lanka time) expires old points and drops birthday bonuses.

### Stamp card (visits)
- **One stamp per visit-day.** A customer gets **1 stamp a day** for any order from **Rs. 1,000** (dine-in, takeaway, delivery; not Uber Eats/PickMe Food orders), on top of their points. A second order the same day doesn't add another stamp.
  - Website/app orders are stamped when the order is **completed**.
  - POS sales paid at the counter are stamped straight away.
- **8 stamps fill a card.** Each full card gives a **free item** for its level:

  | Level | Free item (change in Admin → Customers & rewards) |
  |---|---|
  | 1 | Garlic Bread |
  | 2 | Classic Mint Mojito |
  | 3 | 7 inch Margherita |

  After level 3 the card starts again at level 1 (or keeps giving level 3's item; you choose). Free items are valid for **60 days**.
- **On the phone.** Rewards shows the card: 8 circles that stamp in with the date, the level, "3 more visits for a FREE …", the free items ready to use, and a **QR code** to show at the counter. A mini card is on the home page and Account.
- **Using a free item.** Online: **Use now** adds it to the cart (it needs at least one paid item). At the counter: scan the QR (📷 on the POS) or type the number, then tap **Add free**.
- **Comeback discount (7 days, 15%).** After each stamp the customer has **7 days** to earn the next one, and that visit gets **15% off** (up to Rs. 500), taken off automatically online and on the POS. If they come back later, they still get the stamp, just without the discount, and the next 7 days start again. The card shows a countdown ("⚡ 15% off your next stamp, 3 days left, by Fri 11 Dec").
  - It only applies to a bill that earns a stamp (the Rs. 1,000 minimum is counted before the discount), once per day.
  - It never stacks with a coupon code: the customer gets whichever saves more.
  - It is cut back automatically if it would push the order's profit below the **profit floor** (see below).
- **Receipts** print the card (`[X][X][X][ ]…`) and "CARD COMPLETE!" when one fills up (Receipt designer → *Stamp card*).
- **Cancelling** an order takes its stamp back. If that order filled a card, the unused free item goes too, and a free item used on a cancelled order becomes available again.
- **Admin → Customers & rewards** has the rules (stamps per card, smallest bill, delivery counts or not, days to use it, the levels, the comeback days/percent/cap) and **± Stamps** for each customer.

### Points + stamps without losing money
Both schemes run together: every order earns points **and** (once a day) a stamp. To keep the shop profitable:
- **Profit floor (25%).** A comeback discount is reduced so the order still keeps at least 25% profit after food, packaging, royalty and charity costs. Free items are only added to an order with at least one paid item.
- **No double discounts.** The comeback discount and a coupon don't stack. Points are earned on what the customer actually paid, never on free items or discounts.
- **Worst-case calculator** (Admin → Customers & rewards → Stamp card). For a regular who fills a card at a given bill size, it shows what they get back (comeback discounts + the dearest free item + the points they can cash in), what that really costs you at food cost, and the profit left (orange under 15% profit, red at a loss).
- **Rewards health · last 30 days** (Admin → Customers & rewards): comeback discounts, stamp free items and points free items actually given, at cost, against members' sales.

### Offer notifications (push)
- **Who gets them.** Customers who turn on **Offers & free-item alerts**:
  - The installed app asks once, a few seconds after it opens ("Not now" asks again after 2 weeks).
  - There is also a switch on Rewards and Account → Profile.
  - Allowing order-tracking notifications does **not** sign someone up for offers.
- **Sending.** **Admin → Offers & notifications** → title, message and which page it opens → **Send**. You can send to everyone with offers on, or only to signed-in members who agreed to marketing. Sent offers are listed with how many phones got them.
- **Stamp alerts.** Customers with notifications on also get "Stamp 5 of 8 ✅" and "Card complete! 🎁" alerts.
- **iPhone.** Notifications only work once Hungry Bar is **added to the Home Screen** (iOS 16.4+) and opened from there. The switch explains this.

### Uber & PickMe Flash delivery (website orders)
Website/app delivery goes **only by PickMe Flash or Uber**, and the customer pays **exactly their fare**: we add nothing on top and there is no free delivery. Our own riders are switched off for website orders. They can still take phone orders from the POS, and Admin → Delivery & tables → *Our own riders also deliver website orders* switches them back on.
- **Booking is by hand, for now.** Neither company offers a booking connection for Sri Lanka: Uber's business page says Uber Direct is "not available in your country", and PickMe has no public Flash API (business deliveries go through their corporate hotline). The code keeps the booking step in one place (POS → Orders → **Add rider link**), so a direct booking can be added there if either one opens an API.
- **Price shown to the customer.** It is measured from the shop's map pin to the customer's pinned location, or from the delivery area's distance: straight-line km × 1.3 for roads, then base fare + per km, rounded up to Rs. 10, with **no margin**. The customer sees "≈ Rs. 280". The area list shows each area's estimate.
- **Who pays the rider.** The customer picks:
  - **Add to my bill:** the bill shows the estimate. When staff type the real fare, an **unpaid bill changes to exactly that fare**, and the customer's tracking page shows "Rs. 290 (PickMe Flash's fare)". A bill already paid online keeps the estimate. Admin → Orders → the order then shows the difference to give back or that we covered.
  - **Pay the rider:** the bill is food only, and the customer pays the fare in the app to the rider in cash.
  - Cash on delivery for the food can be switched off for courier orders.
- **At the shop.** POS → Orders shows a 🏍️ PickMe/Uber badge and **"Add rider link"**. It has the address and phone to copy, an **"Open Uber with this drop-off"** button (Uber's own link: choose the parcel / Connect option in the app) and the map pin. Paste the trip's tracking link, type the fare the app charged, then **"Rider picked up"** tells the customer "On the way".
- **Admin → Delivery & tables → Uber / PickMe Flash** has the rates, furthest distance, payment choices and the shop's map pin. It also compares the last 30 days' estimates with the real fares ("the estimates are 8% too low: raise the base fare…") so you can tune the rates until customers see close prices.

### Uber Eats & PickMe Food orders (their tablets)
Orders that come in on the Uber Eats / PickMe Food tablets are typed into the POS with the **Uber** or **PickMe** button.
- **Prices on the apps = menu + 25%**, rounded up to Rs. 10 (Rs. 990 → Rs. 1,240). In Uber/PickMe mode the POS shows the app prices on every button and the ticket, so the total matches the app's order. Change the % and rounding in Admin → Settings → Ordering.
- **The apps keep 33%.** Until you say otherwise, "what we get" is worked out as the total minus 33%.
- **What we really got.** Each order's payout depends on the app's promotions and marketing charges, so type it: the **"We get"** box next to the order ID on the POS, or later with **💰 Payout** in POS → Orders (also on Admin → Orders → the order), from the tablet or the weekly statement. The app's cut and the order's profit then use the real figure.
- **Reports → Money** has an **Uber / PickMe orders** table: orders, sales on the app, what the app kept (and %), what we got, how many payouts were typed, food & packaging cost, and profit.

### Expenses & bills (owner only)
**Admin → 🧮 Expenses & bills** is for everything the shop spends that isn't stock: **rent, electricity, water, gas, staff salaries, marketing & ads, website/apps/software, phone & internet, repairs, cleaning, bank & card fees, licences & taxes, transport** and other.
- **Add expense:** pick the type, amount, date and how it was paid (bank, card, cash, or **cash from the till**). Till payments are also taken out of the open shift's cash, so the drawer count stays right. Salaries can name the person. Tick **Comes every month** to put it on the monthly list.
- **Monthly bills:** rent, CEB, water, each salary, subscriptions… each with its usual amount (0 if it changes) and due day. Every month the list shows **paid ✓** or **Mark paid** (one tap, amount ready to check), and late ones turn red. The owner's dashboard shows bills due in the next 3 days.
- **Each month:** total spent compared with last month, bills paid, salaries, the biggest cost, a "where the money went" breakdown and every payment, with **Delete** for mistakes.
- **Reports → Money:** the running costs come off the profit, type by type, ending in **"Profit after running costs"**. There is a **Running costs** column and a **Net profit** column in the month table, plus *Running costs by type* and *Running costs paid* tables. They're in the PDF and Excel downloads too. Running costs belong to the whole shop, so they're left out while a report is filtered to one channel or order type.

### Fixing mistakes: delete an order
POS → Orders (or Admin → Orders → the order) → **🗑 Delete**, with a reason. Owners and managers can delete straight away; a cashier needs a manager PIN. Deleting puts back the stock (recorded as "VOID" movements with the reason), returns points/stamps/free items/promo uses, removes the order from sales and sector balances, and leaves a note in the admin notifications saying who deleted what. **POS → Orders → 📋 Done today** lists the last 18 hours' finished and cancelled orders so a mistaken one can still be found.

### Staff app (tablets & phones): "Hungry Bar Staff"
A **separate installable app** for the team, next to the customer app. It has its own name (**HB Staff**), a dark icon with **STAFF** on it, and opens on the staff home (`hungrybar.lk/staff`). Customers keep the red Hungry Bar app and never see staff screens.
- **One app for every staff screen.** POS, each kitchen section, rider, back office, and reports (owner only). Each person only sees what their role allows.
- **Each tablet opens its own screen.** Set a tablet once (e.g. *Kitchen: Pizza*) and the app goes straight there every time it starts, and after every sign-in on that tablet. Change it from ⌂ → **This device**.
- **Setting up:** **Admin → Staff app & tablets** has a QR code for each spot (POS, each kitchen section, rider, back office, reports) plus a print button.
  1. Scan the code on the tablet and sign in.
  2. Tap **Install Hungry Bar Staff**. On iPad / iPhone: Share → **Add to Home Screen**.
  3. Open HB Staff from the home screen.
- **Moving around:** a **⌂** button on the POS, kitchen, rider and back office screens goes back to the staff home. **Switch user** is there too.
- **How it installs:** it is a web app, so there is no app store and no APK. Android tablets install it from Chrome as a real app (app drawer and recent apps). iPads add it to the home screen. Updates arrive with every deploy.

### Staff meals
When the team eats from the menu, record it so stock stays right and the cost is counted.
- **POS:** add the items to the ticket as usual → **🍽️ Staff meal** (under the ticket) → tap who is eating → **Record**. Nothing is charged and it isn't a sale. Stock comes off with the same recipes as a sale (shown as **STAFF MEAL** in Stock → Log). A kitchen ticket prints marked **STAFF MEAL / FOR <name>** when printing is set up.
- **Admin → 🍽️ Staff meals:** each month's meals, **cost to us** (food + packaging at cost price), the menu value, the average meal, a by-person table and every meal. **Remove** a mistaken one and the stock goes back.
- **Reports:** Money shows a **Staff meals** line and tile ("Profit after refunds, wastage & staff meals"), plus a column in the month table. Stock has a **Staff meals** column next to **Sold**. Team shows meals per person and a list. Staff meals are kept apart from sales, so sales, sectors (royalty, charity…) and customer numbers are not changed by them.

### TV menu boards (3 × 32" TVs above the counter)
Open **`hungrybar.lk/tv`** for the links, live previews and tips. On each TV's browser (or a TV stick), open one link and press OK / click for full screen:
- **`/tv/1` – left TV, pizzas:** round pizzas with 7/9/12 inch prices, toppings, veg marks and bestseller stickers; Detroit squares; build-your-own base prices; crust choices.
- **`/tv/2` – middle TV, animated promos:** every Hungry Deal (pizza rolls in, items pop in, "Save Rs." burst), the live pizza builder (sauce, cheese, meat and veg drop onto the pizza), fresh juices, Hungry Rewards with a **QR code to order**, and any **homepage banner that has a picture** (so the owner can add their own promo artwork). A ticker with every deal runs along the bottom. `?slide=N&hold=1` keeps one slide on screen.
- **`/tv/3` – right TV:** subs & sandwiches, sides, fresh juices, mojitos and drinks, balanced over three columns.
- Built for **1920 × 1080** and scaled to fit any screen. Prices and items come from the menu: edits show on the TVs within about 2 minutes, and new items fit in by themselves (rows and names shrink to fit). The screens keep themselves awake where the browser allows and reload twice a day.

### POS (tablet)
- **Taking orders.** Tap a size to add a pizza, tap the picture to customise, tap a **combo** to choose its items. Tap a juice, sub or sandwich to add it as it is, or **✎ Customise** to change it; "Build your own" ones open the builder (every step on one screen). Tap a ticket line to change it. Covers takeaway, dine-in (table), delivery, **Uber** and **PickMe**.
- **Customers and points.** Look up the customer by phone to see their **points** and tap "Use points" to claim rewards. Points to be earned show on the ticket.
- **Payments.** Cash keypad with change, card, and pay-later tabs. A manager PIN approves discounts and voids. Shifts track the cash drawer and print a Z report.
- **Printing.** Bluetooth (Chrome on Android), the RawBT app, or the normal print dialog. Prints receipts with points, kitchen tickets, and opens the cash drawer.
- **Kitchen tickets by section.** Each kitchen gets its own ticket (KOT) on its own printer: **Pizzas & Sides** (Pizzas, Pizza Slices, Detroit Squares, garlic bread, lasagna and the other sides), **Subs & Sandwiches** (and Gym Food), **Drinks Bar** (juices, mojitos, milkshakes, iced coffee, falooda, protein shakes). Water and anything not in a kitchen go on the **Counter** ticket, which the main receipt printer prints. Deals are split into their parts, and each ticket lists the order's other sections so the counter knows what to wait for. If a section's printer can't be reached, its ticket prints on the main printer marked `** PIZZA PRINTER OFFLINE **`. Change the sections and their categories in Admin → Receipt designer → *Kitchen tickets by section*.

### New online orders: ring → accept → print
- **The POS rings.** A new website/app or table-QR order rings the POS and fills the screen: **"New order received!"** with the customer, phone, address, items, note and total. It rings **non-stop with a loud phone ring** (and the tab title flashes) until someone **accepts it** or taps **Check / reject** to look at it. If a checked order is still waiting 3 minutes later, it rings again. Opening **Orders** also counts as checking the orders waiting at that moment; an order that comes in while Orders is open still rings and pops up.
- **✓ Accept & print.** One tap accepts the order (the customer's tracking page moves to "Accepted"), sends it to the **kitchen screen**, and prints the **kitchen tickets and the receipt** together on that tablet.
- **"Check / reject"** opens Orders to cancel or change it. **"Remind me in 2 min"** hushes it for 2 minutes. A newer order rings again straight away.
- **Which device prints.** Each device has a switch in **Orders → "Print accepted online orders on this device"**. It's on by itself on a tablet with a printer set up. Turn it on only on the counter tablet with the printer. If an order is accepted on another device (a phone, the admin laptop), the printer tablet prints it within a few seconds. Each order prints once, even with two tablets on.
- **"🖨️ Ready to print" bar.** With the RawBT app (or the print dialog), Android only lets the printer open straight after a tap. When an order is accepted elsewhere, or the printer is off, a big **Print #1006** button appears at the bottom: one tap prints it.
- **Pop-up alert.** Orders → **🔔 Pop-up alert when the POS isn't on screen → Turn on** (once per tablet): if another app is open, the tablet shows "New order #1006" and tapping it opens the POS.
- **Sound.** Browsers block sound until the screen is touched once. After opening the POS or kitchen screen, tap anywhere when the yellow **"Tap anywhere to turn on the new-order ring"** bar shows. Keep the tablet's volume up. The screen stays awake while the POS or kitchen screen is open.

### Kitchen display & rider app
- **Kitchen display:** New → Making → Ready, with timers and combo items spelled out. It rings when an accepted order arrives.
- **A tablet for each kitchen section.** Open `/kitchen` on each tablet and tap its section at the top (**Pizzas & Sides**, **Subs & Sandwiches**, **Drinks Bar**, **Counter**); the tablet remembers it (or open `/kitchen?s=pizza`). That tablet shows **only its own items**, rings only for them, and has its own **Start** and **Done** buttons. Each order also shows how the other sections are getting on (⏳ / 🔥 / ✅). The order moves to *Preparing* at the first Start and to **Ready** (customer told, rider called) only when **every section in it is done**. **All sections** is the old all-in-one view. The POS **Orders → Active** list shows the same section progress on every order.
- **Clear making steps for custom items.** Anything built or changed by the customer shows step by step what goes in, in making order, with amounts: e.g. *Blend: Mango 165 g (⅔ glass)*, *Meat: Tandoori Chicken · 70 g*. Changes are tagged in colour: **EXTRA**, **NO** (crossed out), **LESS**, **CHANGED**. The same steps print on the kitchen tickets (`++` extra, `XX` no, `--` less, `>>` changed). Menu items ordered exactly as they are just show their name.
- **Kitchen recipe book (SOP sheets)** at `/kitchen/sop` (📖 **Recipes** on the kitchen screen, **Recipe book** in the staff app). One sheet per menu item, made for a tablet:
  - Tabs per kitchen (**Pizzas & Sides**, **Subs & Sandwiches**, **Drinks Bar**, **Counter**) plus **Deals**, with a picture tile per item and a search box. A tablet opens on its own kitchen.
  - Each sheet: a picture of the finished item; **Ready in**, oven temperature and time (or press / blender seconds), slices; **Get ready** with every ingredient and its grams or ml and the box/cup; **Before you start** (hand washing, gloves, sanitising, date labels); big numbered steps, each with a drawing (pizzas build up layer by layer: dough, sauce, cheese, meat, veg, baked, cut), a picture of each ingredient with its amount, and a **timer** on baking, toasting and blending that beeps when done; **Check before it goes out**.
  - Pizzas: switch size and crust on the sheet; the dough weight, stretch size, bake time and slices follow. Thin crust gets the rolling-pin step. Detroit Box: oil the pan, press the dough, cheese to the pan edges, sauce stripes, bake, loosen and cut squares. Build-your-own juice / sub / sandwich sheets list every choice with one portion's grams, plus a **portion chart**.
  - **▶ Step by step** shows one big step at a time with Back / Next (arrow keys work), for wet hands.
  - Grams come straight from the recipes (Menu and Builders & recipes), so the sheet always matches what stock is charged for.
- **"How to make" from an order.** On the kitchen screen, tap any item on an order: a pop-up shows that item's sheet **as the customer ordered it**: their size and crust, "Make 2 of these. The grams below are for one.", the customer's note, and every change in colour (**EXTRA**, **LESS**, **NO**, **CHANGED**, with "CUSTOMER CHANGED THIS" on the step). A deal opens with a tab for each item inside.
- **Admin → Kitchen recipes (SOP)** (`/admin/sop`): the kitchen numbers used on every sheet: what staff call the oven, pizza / Detroit / sides oven temperatures, the edge left without sauce, sandwich press and blender seconds, per pizza size the stretch size, bake minutes and slices, and the "Before you start" lines. These start from sensible defaults (a size named in inches is stretched to that size: 7 inch, 7 min, 4 slices; 9 inch, 8 min, 6; 12 inch, 9 min, 8; Detroit 13 min at 260 °C, 4 squares; pizza oven 250 °C): check them against your oven. **Edit sheet** per item: a note on top, its own minutes and °C, new wording for any step, hide a step, add your own steps anywhere (with an optional timer), and extra checks, with a live preview. **Back to standard** removes the item's changes.
- **Rider app:** maps link, call button, collect cash, mark delivered.

### Fruit check (staff phones, at the market)
- **Staff app → 🍍 Fruit check** (`/staff/fruit`, any staff role): the phone camera watches a square. Hold **one fruit** still in it: after about a second it takes one photo by itself and a free AI says, in plain English, **"Perfect for juice today"**, **"Buy for tomorrow"**, **"OK, not the best"** or **"Don't buy"**. Below: *Juice today* and *Tomorrow* (Yes / Maybe / No), a quality score out of 10, what's good, the faults it can see, and the **hand check** that confirms it (smell the mango's stem, knock on the watermelon, shake the passion fruit…). Silent, with a short vibration.
- **One by one:** after a check it waits for a different fruit (or the same one turned round to show the other side). **Check now** takes a photo straight away; **Pause** stops it. Pick the fruit in the chips (or leave **Any fruit**) and where you're buying (a supplier, or type the market and stall); the phone remembers both. **Mark as bought** on the fruits you take.
- Knows what the juice bar buys: mango, pineapple, watermelon, papaya, avocado, lime, passion fruit, strawberry and mint, with what "ready today" and "ready tomorrow" look like for each (`src/lib/fruits.ts`). The camera only sees the outside of one side, so it's strict and says *Maybe* + the hand check when it can't tell.
- **Switch it on once:** **Admin → Settings → Fruit check**: create a free key at aistudio.google.com (Get API key, no card) and paste it. The key is tested before saving and never sent to phones. (A `GEMINI_API_KEY` Cloudflare variable works too and wins.) It uses Google's free Gemini allowance; when one model's daily allowance runs out it moves to the next. On the free plan Google may use the photos to improve its AI.
- **Purchases & suppliers → 🍍 Fruit checks** (`/admin/fruit-checks`): every check with its photo, verdict, reasons, who checked it and where; **by market or supplier** and **by fruit**: how many were good, "don't buy", average quality, bought, and fruit **bought though it said Don't buy**. Photos are dropped after 90 days by the daily job (the results stay).

### Back-office (admin)
- **Dashboard:** sales, profit, where today's money goes, low stock, best sellers.
- **Automatic stock.** Every sale deducts exact recipe grams: dough, every topping portion by size, boxes, cups, wraps, bags. **Combos and free reward items deduct stock too.**
- **Sectors & money:** food cost, packaging, royalty, charity, delivery fees, Uber/PickMe fee and profit, per day and as running balances, with payouts.
- **Menu.**
  - Products, sizes, prices, recipes with live cost and profit.
  - **Combo editor** (choices, options, top-ups).
  - **Photo upload** for each item and category tile. Photos are resized and compressed automatically, and the drawing is used until a photo is added.
  - Serving hours and the veg flag.
  - **Customers can change it (live builder):** turn a juice, sub or sandwich into a customisable item.
  - **📄 Menu PDF (Uber / PickMe)** (`/admin/menu-pdf`): the whole menu on A4 pages to send to Uber Eats or PickMe Food, or to print. A cover (logo, address, phone, hours, contents), then every item with its picture, price per size, description and what it comes with, plus every choice laid out the way the apps build a menu: choice groups marked **Required · pick 1** or **Optional · up to N**, with the extra price of each choice. Shared choices are listed once at the top of their section (crust and extra toppings by pizza size, bread and extra fillings for subs and sandwiches, sweetness, ice and extras for juices); each item adds its own (remove toppings free, deal picks with top-ups, build-your-own fillings and fruits). Pick **Uber Eats prices**, **PickMe Food prices** (menu + the app markup in Settings → Orders, rounded up: the same prices the POS uses for app tickets) or **Website prices**, then **Download PDF** → *Save as PDF*, A4. It always uses the menu as it is now, so download it again after price changes. **What's on this menu** (above the PDF) ticks which sections and items the apps sell (a deal goes too when one of its parts is unticked; new menu items show up ticked) and sets the address and opening hours on the cover, without changing the website's own (blank = the website's). Out of the box it leaves out Hungry Deals, Detroit Squares, Drinks, Garlic Bread and both lasagnas. Settings → Orders shows what Rs 1,000 on the menu becomes on each app and what you keep after the app's cut (Uber's % is taken from the Uber price).
- **Other pages.**
  - **Builders & recipes:** pizza builder grams and prices per size, plus the juice, mini sub and sandwich choices (fruits, sweetness, ice, extras, bread, sauces, meats, cheese, veggies): stock item and amount, extra price, most portions, default, veg, on/off
  - Purchases with weighted-average costing
  - Suppliers
  - Wastage
  - **Homepage banners**
  - **Customers & rewards** (rewards menu, stamp card levels, add or remove points/stamps with a reason)
  - **Offers & notifications** (send an offer to customers' phones)
  - Promo codes
  - Delivery areas
  - Printable table QR codes
  - Staff PINs and shifts
  - **Receipt designer**
  - **Reviews** (average stars, tags, every comment, low ratings flagged)
  - Settings (hours, ordering, points rules, **SMS login**)
  - **Start fresh** (owner only, Settings → Start fresh, `/admin/start-fresh`): clears the day-to-day records to start again from zero. Tick what to clear (each shows how many records it holds): **sales and orders** (with reviews, sector money and alerts; order numbers restart at #1, promo uses and customers' order counts go to 0), **shifts and cash drawer**, **stock** (every item to 0, all stock history and purchases), **staff meals**, **expenses**, **customer points and stamps**, and, off unless ticked, **customer accounts**. **Download backup** first gives one JSON file with all of it. Type START FRESH to clear; it's all or nothing, and the alerts list notes who did it. Never cleared: menu and prices, recipes and recipe sheets, stock items and suppliers, staff and PINs, settings, delivery zones, tables, promo codes, banners and the monthly bill list.

### Reports (owner only)
Admin → **📈 Reports**. Only the **owner** account sees the link and can open the page. Managers get an "Owner only" message, and the check is made on the server.

- **Filters:** period (today, yesterday, last 7/30/90 days, this month, last month, this year, any of the last 24 months, or your own dates), channel, order type, and what to compare with (the period before, or the same time last year). The address bar keeps your choices, so you can bookmark a view.
- **Overview:** the headline numbers, each with its change, plus a short "in plain words" summary and the daily (or monthly) sales chart.
- **Sales:** busiest hours and days (heat map), channels, order types, payments, delivery areas and couriers, promo codes, basket size, and cancellations with reasons.
- **Money & accounts:** profit & loss, month by month, money set aside per sector (collected, paid out, still held), supplier bills, payouts and the cash drawer.
- **Products:** fastest and slowest movers, items that didn't sell, what's rising and falling, sizes, crusts, toppings added or removed, build-your-own favourites, and what's bought together.
- **Customers:**
  - Groups: regulars, coming back, new, cooling off, at risk, tried once, lost. Each group comes with what to do about it.
  - How often people come back and how long between orders.
  - Monthly "coming back" tables.
  - Top customers (phone numbers partly hidden).
  - What new and returning customers order.
  - Rewards and stamps.
  - Reviews.
- **Stock:** stock value, what was used and bought, wastage, how many days each item will last, and supplier bills.
- **Team:** orders and sales by staff member, kitchen times by hour, riders, shifts with cash over or short, and wastage by person.
- **Royalty & charity:** what was set aside, by item and month, what's been paid, and what's still owed.
- **Downloads ("PDF / Excel"):** choose everything or only some sections. The **PDF** is an A4 report you can share straight to WhatsApp or email from a phone, or download or open. **Excel** has one sheet per section with real numbers you can add up. Both follow the filters on screen.

---

## ⚠️ Numbers you must check (sample data)

Pizza, sub and sandwich prices, pizza royalty and charity, and the sub/sandwich royalty (Rs 20) and charity (Rs 10) come from the owner's **costing sheet (Dec 2026)**, applied to the live menu by the migration `20261230120000_menu_sheet`:

| Pizza | 7" | 9" | 12" | On it (all have sauce and mozzarella) |
|---|---|---|---|---|
| Margherita | 1,100 | 1,650 | 2,300 | |
| Double Cheese | 1,350 | 1,950 | 2,950 | cheddar |
| Veg Loaded | 1,250 | 1,900 | 2,800 | bell pepper, olives, capsicum, onion |
| Spicy Chicken | 1,550 | 2,550 | 3,250 | spicy chicken + the Veg Loaded veg |
| Tandoori Chicken | 1,650 | 2,650 | 3,350 | tandoori chicken + the veg |
| Beef | 1,850 | 2,850 | 3,650 | beef + the veg |
| Chicken Pepperoni | 1,650 | 2,650 | 3,350 | chicken pepperoni + the veg |
| Beef Pepperoni | 1,850 | 2,850 | 3,650 | beef pepperoni + the veg |

Mini subs: Cheese 510, Tandoori Chicken 560, Spicy Chicken 560, Beef 740. Sandwiches: Grilled Cheese 490, Tandoori Chicken 540, Spicy Chicken 540, Beef 720. The sizes are now 7, 9 and 12 inch (the old 1, 2 and 4 Person rows, renamed). Detroit squares, the Hungry Deals and Mix Meat Special are hidden, not deleted: switch them back on in Admin → Menu. Sides: Garlic Bread 100, Chicken Lasagna 1,150, **Beef Lasagna 1,450** (its ready-portion cost, Rs 600, is a guess). No French fries for now.

**Drinks bar, slices and gym menu (Dec 2026 guide)**, added to the live menu by the migration `20261231120000_menu_guide` (the data is in `prisma/menuGuide.ts`; new stock items start at 0):

| Section | Items (Rs) |
|---|---|
| Pizza Slices (⅛ of the 12 inch, grab & go) | Margherita 390 · Veg Loaded 460 · Double Cheese 490 · Spicy Chicken 530 · Tandoori Chicken 550 · Chicken Pepperoni 550 · Beef 590 · Beef Pepperoni 590 · **Slice & Mojito** deal (2 slices + a mojito) 1,590 |
| Fresh Juices, Regular 350 ml / Large 450 ml | Lime 350/420 · Watermelon 450/550 · Papaya 450/550 · Pineapple 490/590 · Mango 590/690 · Avocado 650/790 · **Kuwwath** (banana, dates, bee honey, milk) 690/850 · Build your own 450/550. All without sugar unless the customer adds it |
| Monin Mojitos, 450 ml | Classic Mint 590 · Passion Fruit 650 · Watermelon 650 · Green Apple 650 (new) · Strawberry 690 · Blue Lagoon 690 · Lychee Rose 690 (new) |
| Milkshakes, 450 ml | **Ice Milo** 650 · Banana Kithul 750 · Classic Vanilla 850 · Mango 890 · Chocolate Fudge 890 · Cookies & Cream 990 |
| Iced Coffee, 450 ml | Ceylon Kopi 690 · Iced Latte 750 · Coffee Frappe 790 · Iced Caramel / Hazelnut / Vanilla Latte 850 · Iced Mocha 850 |
| Falooda | Classic 750 · Royal Dry Fruit 1,090 |
| Protein Shakes | With whey: Lean Choco Protein 1,090 · Banana Power 1,190 · Protein Iced Coffee 1,190 · Mango Protein Smoothie 1,290. No whey: Chocolate Protein Milk 850 · Peanut Banana Gainer 950 · Peanut Coffee Protein 950 |
| Gym Food | Chicken & Egg Protein Sandwich 790 · Double Chicken Lean Sub 820 · Gym Breakfast Box 1,190 · Tandoori Chicken Protein Bowl 1,290 · **Gym Power Combo** (box + no-whey shake) 1,890 · **Protein Pizza** 7" 1,890 (in Pizzas) |

Chocolate drinks (Chocolate Fudge Shake, Iced Mocha, Ice Milo, Chocolate Protein Milk) use **Ambewela chocolate milk** instead of fresh milk + sugar, and **Hershey's chocolate syrup** (it replaced the chocolate sauce and cocoa powder). Everything else uses fresh milk. These came in with the migration `20261231140000_drinks_recipes`.

Supplier costs for the new stock items (Monin Rs 7.1/ml, whey Rs 10/g, milk Rs 0.55/ml, Ambewela chocolate milk Rs 0.6/ml, Hershey's Rs 3.3/g, Milo Rs 2.8/g, dates Rs 1.8/g, bee honey Rs 4/g…) are estimates: correct them in Admin → Stock so the profit reports are right.

The rest are **placeholders** — edit them in admin:

| What | Where to fix | Placeholder |
|---|---|---|
| Grams per topping for 9" / 12" | Admin → Pizza builder & recipes | 7" uses your numbers (chicken/cheese 45g). 9" ≈ ×1.5, 12" ≈ ×1.9 |
| Sauce | same | 40g scoop, Rs 60 on 7"; 60g/Rs 90 on 9"; 75g/Rs 110 on 12" |
| Dough | Sizes | 180 / 270 / 320 g (yours). Detroit 200 g (guess) |
| Ingredient costs & opening stock | Admin → Stock | All guesses — **do a full stock count first** |
| Mini sub & sandwich recipes | Admin → Menu → each item | 70g meat, 15g sauce, 20g mayo per 8" sub; sub roll Rs 70 |
| Combo deals & top-ups | Admin → Menu → Hungry Deals | Suggested: Solo Hungry 1,490 · Couple's 2,750 · Family Feast 4,790 · Sub Squad 1,690 · Detroit Duo 2,590 |
| Rewards menu & bonuses | Admin → Customers & rewards / Settings | 150–1,650 pts; welcome 100; birthday 200 |
| Extra topping prices | Pizza builder | Rs 80 (peppers, capsicum, olives), Rs 60 (onion) on 7". New add-ons copy the closest one: Cheddar = Mozzarella, Spicy Chicken = Tandoori Chicken, Chicken Pepperoni = Beef Pepperoni |
| Custom-pizza base price | Sizes | Set so base + 1 sauce + 1 cheese = your Margherita price |
| Detroit royalty | Sizes | Rs 100 (charity Rs 35 by the 3.8% rule) |
| Food photos | Admin → Menu → each item → Upload photo | The site shows drawn art until you add photos |
| Delivery areas outside Dehiwala | Delivery & tables | Rs 200–400 |
| Uber / PickMe commission & app prices | Settings → Ordering | Both keep 33%. Uber prices = menu + 33% (you keep about Rs 891 of every Rs 1,000 menu price), PickMe = menu + 25%, rounded up to Rs 10 |
| Monthly bills (rent, CEB, water, salaries…) | Expenses & bills | None yet: add them once and mark them paid each month |
| **Uber / PickMe Flash delivery rates** | Delivery & tables → Uber / PickMe Flash | **Guesses:** PickMe Rs 250 for 2 km + Rs 65/km, Uber Rs 280 for 2 km + Rs 70/km. Customers pay the real fare anyway, but check a few addresses in the apps so the estimate they see is close |
| Shop map pin & area distances | Delivery & tables | The pin is a guess near Dehiwala: set it from the shop; set each area's km so customers who don't pin still see a price |
| Comeback discount & profit floor | Customers & rewards → Stamp card | 15% within 7 days, up to Rs 500; 25% profit floor |
| Staff PINs | Staff | **Owner 1234, Cashier 1111, Kitchen 2222, Rider 3333 — change them!** |

---

## Running it on a computer (for testing)

Needs Node.js 20+ and PostgreSQL.

```bash
npm install
cp .env.example .env        # then set DATABASE_URL / DIRECT_URL to your local Postgres
npx prisma migrate deploy
npm run db:seed             # real menu + sample stock
# or: npm run db:seed:demo  # also adds ~3 weeks of fake orders so the dashboard has data
npm run dev
```

Open http://localhost:3000. Staff login is at http://localhost:3000/staff/login.

While `SMS_PROVIDER="console"`, login codes are shown on screen on your own computer (`npm run dev`). The live site refuses to sign anyone in until a real SMS provider is set (see step 4.2 below).

---

## Going live on Cloudflare + Supabase (step by step)

Your setup: **hungrybar.lk registered at the LK Domain Registry → nameservers on Cloudflare → the app runs on Cloudflare Workers → data in Supabase.** Everything deploys straight from GitHub.

### 1. Supabase (the database)
1. supabase.com → **New project** → region **South Asia (Mumbai)** → set a strong database password using **only letters and numbers** (symbols like `@ # /` break the connection string).
2. When it's ready click **Connect** → **ORMs** tab → **Prisma**. The `.env` box there has both strings (replace `[YOUR-PASSWORD]` in both, and leave out the quotes):
   - port **6543** (transaction pooler, `?pgbouncer=true`) → this is `DATABASE_URL`
   - port **5432** (session pooler) → this is `DIRECT_URL`
   - Don't use the "Direct connection" (`db.<project>.supabase.co`): Cloudflare can't reach it. Ignore the `@supabase/supabase-js` install command and the `NEXT_PUBLIC_SUPABASE_*` keys Supabase shows for Next.js; this app talks to the database directly.
   - Forgot the password? **Project Settings → Database → Reset database password**.

### 2. Cloudflare Worker (the app)
1. Cloudflare dashboard → **Workers & Pages** → **Create** → **Import a repository** → choose GitHub → `hungrybar`.
2. **Project name: `hungrybar`** (must match `wrangler.jsonc`). Production branch: `claude/funny-faraday-14ka3e` (the repo's default branch).
3. Build settings:
   - **Build command:** `npm run cf:build` (Cloudflare's default `npm run build` also works: inside Cloudflare's builder it runs the same full build)
   - **Deploy command:** `npx opennextjs-cloudflare deploy` (the default `npx wrangler deploy` also works)
4. **Build variables** (used while building — creates the tables and loads the menu on the first deploy). Add them as **Secrets** under **Settings → Build → Variables and secrets** (not the list at the top of Settings). Without them the build fails a few seconds into "Building". The build's first step checks both strings and the password and says in plain words what to fix (it never prints the password):
   - `DATABASE_URL`, `DIRECT_URL`
5. Click **Deploy**. Every push to the branch starts a new build (**Deployments** tab); to rebuild without a code change, open a build there and press **Retry build**. Until a build succeeds the Worker shows Cloudflare's "Hello world" placeholder.
6. **Settings → Variables and Secrets** (used while the site runs) — add, then redeploy:

Text variables added here are kept on every GitHub deploy (`keep_vars` in `wrangler.jsonc`).

| Name | Type | Value |
|---|---|---|
| `DATABASE_URL` | Secret | the port-6543 string |
| `AUTH_SECRET` | Secret | any long random text (40+ characters) |
| `CRON_SECRET` | Secret | another long random text |
| `SITE_URL` | Text | `https://hungrybar.lk` |
| `SMS_PROVIDER` | Text | `console` until SMS is set up |
| `OTP_TEST_MODE` | Text | `true` **only** for a private trial (shows login codes on screen — remove before going public) |

### 3. Connect hungrybar.lk
1. In Cloudflare **DNS → Records**, delete any old `A`, `AAAA` or `CNAME` records for `hungrybar.lk` and `www` (keep email `MX`/`TXT` records).
2. Worker → **Domains** tab → **+ Add Domain** → `hungrybar.lk`. Repeat for `www.hungrybar.lk`.
   Cloudflare creates the DNS records and the HTTPS certificate itself — usually live within minutes.

### 4. First things on the live site
1. `hungrybar.lk/staff/login` → Owner PIN **1234** → Admin → Staff → **change every PIN**.
2. **SMS login codes (customers can't sign in until this is done).** Customers sign in with a code sent by SMS. While `SMS_PROVIDER` is `console`, the live site refuses to send codes ("Sign-in by SMS isn't switched on yet").
   1. Make a [notify.lk](https://notify.lk) account and top it up. Request a sender ID such as `HungryBar` (approval takes a day or two). Until it's approved, use `NotifyDEMO`.
   2. In notify.lk → **Settings → API Keys**, copy your **User ID** and **API Key**.
   3. **Easiest:** hungrybar.lk → Admin → **Settings → SMS login** → choose **notify.lk** → paste the User ID, API Key and sender ID → **Save**. It works straight away; no redeploy. (The key is stored in the database and never shown again; only its last 4 characters are.)

      **Or** in Cloudflare (this wins over the admin form if both are set): Workers & Pages → `hungrybar` → **Settings → Variables and Secrets** → add:

      | Name | Type | Value |
      |---|---|---|
      | `SMS_PROVIDER` | Text | `notifylk` (replaces `console`) |
      | `NOTIFYLK_USER_ID` | Text | your User ID |
      | `NOTIFYLK_API_KEY` | Secret | your API Key |
      | `NOTIFYLK_SENDER_ID` | Text | your approved sender ID |

      Then click **Deploy**.
   4. Admin → Settings → **Send test SMS** to your own phone. A failed send shows notify.lk's own error message.

   [text.lk](https://text.lk) works too: `SMS_PROVIDER=textlk`, `TEXTLK_API_TOKEN` (secret), `TEXTLK_SENDER_ID`.
3. **Notifications (order updates, stamps and offers):** run `npx web-push generate-vapid-keys` once on any computer with Node.js. Add `VAPID_PUBLIC_KEY` (text), `VAPID_PRIVATE_KEY` (secret) and `VAPID_SUBJECT` (`mailto:you@example.com`). Never change the keys afterwards: every phone already signed up would stop getting notifications.
4. **PayHere:** merchant account → add `hungrybar.lk` as an approved domain → add `PAYHERE_MERCHANT_ID`, `PAYHERE_MERCHANT_SECRET` (secret), `PAYHERE_SANDBOX` (`true` to test, `false` for real money).
5. **Tablet POS:** Android tablet → Chrome → `hungrybar.lk/pos` → ⋮ → **Add to Home screen** → turn on the 80mm printer → 🖨️ **Connect printer** (or the RawBT app for Bluetooth-Classic printers).
   **Kitchen printers:** turn on every printer, then on the same tablet tap 🖨️ → *Kitchen sections* → set each section to **Its own Bluetooth printer** → **Find printer** and pick that printer. Use **Test** to check which printer is which. Choices are saved on that tablet. After the app is reopened, Chrome may ask you to tap **Reconnect** once per printer. Web Bluetooth only works with **BLE** printers. RawBT can drive just one printer, so with Bluetooth-Classic-only printers keep the sections on *Main receipt printer*.
   **New-order ring:** tap the screen once after opening the POS (the yellow bar), keep the volume up, and leave Orders → *Print accepted online orders on this device* ticked on this tablet only.
6. **Kitchen screen:** any screen → `hungrybar.lk/kitchen` (Kitchen PIN). Tap it once to turn on the ring.
7. **Table QR codes:** Admin → Delivery & tables → **Print QR cards**.
8. Do a stock count (Stock → Adjust → Physical count) and check the placeholder numbers above.

Every push to the GitHub branch redeploys automatically. The nightly points job runs on its own (see `triggers` in `wrangler.jsonc`).

**Plans & cost:** Supabase Free is enough to start (Pro $25/month when you grow). Cloudflare **Workers Free** allows only 10 ms of CPU per request. Measured in Cloudflare's runtime, this app needs about 15 ms for a simple API call and 50–100 ms to render a page or check a staff PIN, so on the free plan visitors and staff would often see *error 1102 (Worker exceeded resource limits)*. Use **Workers Paid ($5/month)** for the live shop: 30 s of CPU per request, with 10 million requests a month included. You can deploy on Free first and upgrade later under Workers & Pages → Plans; nothing in the code or settings changes. The app is about 2.6 MB compressed, under both plans' size limits (3 MB Free, 10 MB Paid).

**Test it on your own computer in Cloudflare's runtime:** create `.dev.vars` with `DATABASE_URL`, `AUTH_SECRET` (see `.env.example`), then `npm run cf:preview`.

---

## Project structure

```
prisma/schema.prisma      data model (menu, recipes, stock, orders, sectors, staff, shifts, loyalty…)
prisma/seed.ts            Hungry Bar menu + starter data
src/lib/pricing.ts        one pricing engine for website, POS & server
src/lib/costing.ts        recipe → ingredient usage, food & packaging cost, royalty, charity
src/lib/orders.ts         quote/create orders, status flow, stock deduction & return, stamps, low-stock alerts
src/lib/sectors.ts        per-day & all-time sector reports
src/lib/receipt.ts        receipt & kitchen-ticket layout  →  src/lib/escpos.ts (printer bytes)
src/lib/printer.ts        Web Bluetooth / RawBT / browser printing (main + one printer per kitchen section), logo dithering
src/lib/kot.ts            splits an order into one kitchen ticket per section
src/lib/pizzaPaint.ts                  realistic pizza painting (crust, sauce, cheese, topping pieces, tile pictures)
src/components/RealPizza.tsx           the live, animated pizza in the website builder and cart
src/lib/nutrition.ts                   nutrition: standard values per ingredient, per item/person maths, protein suggestions
src/components/store/Nutrition.tsx     nutrition facts panel, pop-up, protein boosts; NutritionGuide.tsx = /nutrition
src/lib/giving.ts                      charity rule for the admin menu editor (accounts only; never shown to customers)
src/components/store/CustomiseModal.tsx the website pizza builder
src/components/PizzaArt.tsx            the drawn pizza illustration (menu cards, kitchen, POS); same 3/4 coverage per portion
src/components/builder/PizzaBuilder.tsx the step-by-step builder (POS)
src/lib/build.ts                       juice / sub / sandwich builder rules: price, checks, stock, nutrition, kitchen steps
src/lib/buildPaint.ts, components/RealBuild.tsx   the live juice glass, sub and sandwich drawings
src/components/store/BuildModal.tsx    the website juice / sub / sandwich builder; builder/ItemBuilder.tsx = POS
src/lib/kitchenSteps.ts                step-by-step making instructions for custom items (screen + tickets)
src/lib/kitchen.ts, lib/kot.ts         kitchen sections: which items go where, per-section start / done
src/lib/sop.ts                         recipe sheets (SOP): steps, grams, timers, checks per item, from an order line or the book; sopData.ts loads them
src/components/sop/*                   SopSheetView (the sheet, timers, step by step), SopBookClient (/kitchen/sop), SopPopup (kitchen screen), SopIcons (drawn step icons)
src/components/admin/SopAdmin.tsx      Admin → Kitchen recipes (SOP): kitchen numbers + per-item sheet editor; actions in lib/actions/sop.ts
src/lib/menuSheet.ts, components/admin/MenuSheet.tsx   the menu PDF for Uber Eats / PickMe (items, prices, choice groups; page app/admin/menu-pdf)
src/app/staff/page.tsx, components/staff/StaffHome.tsx   the staff app home (/staff); lib/staffApp.ts = screens + device start
src/app/staff.webmanifest, src/app/manifest.webmanifest  the staff app's and the customer app's manifests
src/app/admin/tablets/page.tsx         Admin → Staff app & tablets (setup QR codes)
src/lib/staffMeals.ts                  staff meals: record (stock off, cost kept), remove (stock back), monthly totals; API at app/api/staff/meals
src/components/pos/StaffMealModal.tsx  "who is eating" on the POS; admin page at app/admin/staff-meals
src/lib/expenses.ts, lib/expenseCats.ts   running costs: types, monthly bills, till pay-outs; page app/admin/expenses, actions lib/actions/expenses.ts
src/lib/delivery.ts                    Uber / PickMe Flash fare estimates (website delivery); booking by hand in components/pos/OrdersPanel.tsx
src/app/tv, components/tv/*            TV menu boards (PizzaBoard, PromoBoard, MenuBoard; kit.tsx = 1920×1080 stage + pictures); lib/tv.ts = data
tailwind.config.ts, app/globals.css    brand colours and fonts: Anton for every heading, price and title (.h-display / .h-head / .h-title), DM Sans for text
src/app/(site)/…          customer website
src/app/pos, kitchen, rider, admin     staff apps
```
