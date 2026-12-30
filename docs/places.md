# Every named place in and round Poway, and how far it is

Made by `node tools/world/places.mjs --write` (its header says from what); don't edit it by hand. Finished one by hand? Add a line to `tools/world/placesdone.mjs` and run it again.
The names are the map's (OpenStreetMap, © its contributors, ODbL); the game's own signs carry made-up ones. Practices and workshops, which often carry somebody's own name, are listed as what they are; what stands in a house has no name and no spot here.

- **by hand**: its rooms are laid out after that very building.
- **hand-made building**: a building made by hand stands on its spot, the work of that part of town's own file (`src/world/towns`), with its own doors, rooms and made-up names; which of them open is in that town's notes and its walk (`tools/world/towns/ringinside.mjs`), not here.
- **by the system**: a door that opens, and rooms fitted out for what it is, with something to do there (`src/world/anydoor.js`, `roomplaces.js`, `errands.js`). Not that place's own rooms.
- **opens as something else**: you can walk in, but behind the door is another sort of place.
- **not yet**: no way in.

| | Places | By hand | By the system | As something else | Not yet |
|---|---|---|---|---|---|
| Inside the city of Poway | 423 | 8 | 400 | 7 | 8 |
| Round it | 567 | 0 | 531 | 19 | 17 |

198 more are outdoors (parks, courses, parking, memorials) and not listed.

## All buildings, named or not

| | Buildings | Made by hand | By the system, with a door that opens |
|---|---|---|---|
| houses | 30,480 | 343 | the towns' own work (`src/world/homes`) |
| every other building | 1,795 | 902 | 883 |
| detached garages | 1,339 | 72 | 1,256 |
| apartment buildings | 953 | 194 | 758 |
| sheds | 719 | 23 | 654 |
| terraces | 389 | 35 | the towns' own work (`src/world/homes`) |
| canopies | 215 | 17 | open anyway |
| parking decks | 7 | 5 | open anyway |

## Inside the city, the most seen first

How much a place is seen: the streets within 180 m of it, the big ones counting most.

| | Place | What it is | State | In the game | x, z |
|---|---|---|---|---|---|
| 1 | Living Way Church | place of worship | by the system | light a candle, sit a while | -108, -1978 |
| 2 | (a dentist) | dentist | **hand-made building** |  | -135, 367 |
| 3 | Midland Animal Clinic | veterinary | **hand-made building** |  | -83, -1202 |
| 4 | Swagyu Burger | fast food | by the system | eat | 1038, -1982 |
| 5 | California Coast Credit Union | bank | **hand-made building** |  | -114, 368 |
| 6 | Park Chuch | place of worship | **hand-made building** |  | -142, -338 |
| 7 | Mobil | fuel | **hand-made building** |  | -194, 365 |
| 8 | The Picadilly Wine and Spirits | alcohol | by the system | buy a drink | 1076, -1943 |
| 9 | Fresh Donuts & Coffee | cafe | by the system | eat | 1037, -1968 |
| 10 | Domino's | fast food | **hand-made building** |  | -92, 367 |
| 11 | Rigoberto's | fast food | by the system | eat | 1037, -1962 |
| 12 | (an office) | office | by the system | work, deliveries | -81, -2077 |
| 13 | Mobil Mart | convenience | **hand-made building** |  | -196, 348 |
| 14 | Panda Express | fast food | **hand-made building** |  | -82, 368 |
| 15 | Juice & Smoothie | fast food | by the system | eat | 1038, -1956 |
| 16 | 300 Building | school | by the system | help out | -90, -2103 |
| 17 | Poway Adult School Office | educational institution | by the system | work, deliveries | -73, -2073 |
| 18 | Santorini Island Grill | fast food | by the system | eat | 1051, -1944 |
| 19 | 76 | fuel | by the system | fill up the car, buy food | 1010, -1981 |
| 20 | Star Station Smog Check | vehicle inspection | **hand-made building** |  | -205, 348 |
| 21 | Stater Bros. | supermarket | **hand-made building** |  | -224, 458 |
| 22 | Swagyu Chop Shop | butcher | by the system | buy food | 1044, -1945 |
| 23 | Club Pilates | fitness centre | **hand-made building** |  | -120, 314 |
| 24 | European Automotive Center | car repair | **hand-made building** |  | -153, -1309 |
| 25 | Perfect Beauty Bar | beauty | **hand-made building** |  | -120, 302 |
| 26 | The Church of Jesus Christ of Latter-day Saints | place of worship | by the system | light a candle, sit a while | 1155, -1931 |
| 27 | Circle K | convenience | by the system | buy food | 1015, -1959 |
| 28 | 400 Building | school | by the system | help out | -72, -2105 |
| 29 | Mathnasium | prep school | **hand-made building** |  | -121, 291 |
| 30 | In-N-Out Burger | fast food | **hand-made building** |  | -1073, 2329 |
| 31 | Poway Adult School | school | by the system | help out | -59, -2095 |
| 32 | Sunshine Animal Hospital | veterinary | **hand-made building** |  | -120, 281 |
| 33 | O'Brien's Boulangerie | cafe | **hand-made building** |  | -111, 2109 |
| 34 | Toyota of Poway | car | **hand-made building** |  | -80, 478 |
| 35 | Mattress Firm | bed | **hand-made building** |  | 8, 372 |
| 36 | San Diego Cultural Library | library | not yet | no building there | -1524, -6497 |
| 37 | The Life Church of North County | place of worship | **hand-made building** |  | 741, 412 |
| 38 | So Cal Famous Beach Ice | ice cream | **hand-made building** |  | -299, 376 |
| 39 | The Well | place of worship | **hand-made building** |  | -168, -135 |
| 40 | Taco Bell | fast food | **hand-made building** |  | -1080, 334 |
| 41 | The Hop Stop | restaurant | **hand-made building** |  | -88, -1008 |
| 42 | 200 Building | school | by the system | help out | -40, -2075 |
| 43 | Templars Hall | hall | **hand-made building** |  | -172, -1128 |
| 44 | Cornerstone Church of Poway | place of worship | **hand-made building** |  | -66, -133 |
| 45 | Baba Kabob Poway | restaurant | **hand-made building** |  | -299, 370 |
| 46 | Oscar's Mexican Food | fast food | **hand-made building** |  | -1943, 575 |
| 47 | Luckie Coffee | cafe | **hand-made building** |  | -91, -910 |
| 48 | Sam's Barber | hairdresser | **hand-made building** |  | -91, -921 |
| 49 | Crystal Gardens Florist | florist | **hand-made building** |  | 7, 355 |
| 50 | Wholly Crepe | restaurant | **hand-made building** |  | -90, -928 |
| 51 | Smokin J's BBQ | restaurant | **hand-made building** |  | -91, -902 |
| 52 | Cluckin' Bell | restaurant | **hand-made building** |  | -91, -898 |
| 53 | Coffee Wave | cafe | **hand-made building** |  | -299, 365 |
| 54 | Poway Center for the Performing Arts | arts centre | **by hand** | lobby, house, stage, scene shop | 965, -4102 |
| 55 | Iron Pan Thai Kitchen | restaurant | **hand-made building** |  | -299, 359 |
| 56 | Mission Cellars Local Handcrafted Wine | wine | **hand-made building** |  | -80, -984 |
| 57 | Old Poway Market | supermarket | **hand-made building** |  | -80, -955 |
| 58 | NAPA Auto Parts | car parts | **hand-made building** |  | -1412, 2304 |
| 59 | The Barn Redefined | shop | **hand-made building** |  | -79, -971 |
| 60 | (car repair, in a house) | car repair | not yet | drawn as a house |  |
| 61 | Hertz | car rental | **hand-made building** |  | -1371, 413 |
| 62 | Orangetheory Fitness | fitness centre | by the system | work out | -2976, 1016 |
| 63 | Sluggfishing | fishing | **hand-made building** |  | -1031, 350 |
| 64 | 500 Building | school | by the system | help out | -39, -2102 |
| 65 | Poway Gold Family Health Center | clinic | **hand-made building** |  | -1328, 337 |
| 66 | Midas | car repair | **hand-made building** |  | -2011, 556 |
| 67 | Bank of America | bank | **hand-made building** |  | -1964, 509 |
| 68 | (a kindergarten) | kindergarten | **hand-made building** |  | -35, -79 |
| 69 | Best Western | hotel | **hand-made building** |  | 373, 446 |
| 70 | Poway Road Mini Storage | storage rental | **hand-made building** |  | 976, 435 |
| 71 | Raising Cane's | fast food | **hand-made building** |  | -1974, 616 |
| 72 | Saint John of Damascus Orthodox Church | place of worship | by the system | light a candle, sit a while | -1604, -6547 |
| 73 | Roo Automotive | car repair | **hand-made building** |  | 731, 455 |
| 74 | Filippi's Pizza Grotto Poway | restaurant | **hand-made building** |  | -3089, 1003 |
| 75 | Hawaiian Fresh Seafood | restaurant | **hand-made building** |  | -3048, 964 |
| 76 | Franco's Flapjack Family Restaurant | restaurant | **hand-made building** |  | 754, 373 |
| 77 | Sprouts Farmers Market | supermarket | **hand-made building** |  | -243, 295 |
| 78 | Vertical Hold | sports centre | **hand-made building** |  | -786, 1867 |
| 79 | (a plumber) | plumber | by the system | work an hour, have your car seen to, deliveries | 1130, 397 |
| 80 | Calvary Chapel of Poway Valley | place of worship | not yet | no building there | -759, 381 |
| 81 | Sharkey's Cuts for Kids | hairdresser | **hand-made building** |  | -3042, 960 |
| 82 | Hamburger Factory | restaurant | **hand-made building** |  | -175, -1068 |
| 83 | Lutheran Church of the Incarnation | place of worship | by the system | light a candle, sit a while | -1412, -6524 |
| 84 | 7-Eleven | fuel | by the system | fill up the car, buy food | 1067, 389 |
| 85 | Pedder Hyundai of Poway | car | **hand-made building** |  | 382, 361 |
| 86 | Chipotle | fast food | **hand-made building** |  | -328, 367 |
| 87 | Fire Station 2 | fire station | by the system | pay fines, deliveries | 374, -6562 |
| 88 | The Salvation Army | charity | **hand-made building** |  | -1298, 335 |
| 89 | El Ranchito Taco Shop | fast food | **hand-made building** |  | 7, 329 |
| 90 | Starbucks | cafe | **hand-made building** |  | -3035, 957 |
| 91 | McDonald's | fast food | **hand-made building** |  | -2308, 805 |
| 92 | (a dentist) | dentist | by the system | get patched up | -2163, -4227 |
| 93 | Donuts N Things | fast food | **hand-made building** |  | -274, 311 |
| 94 | Artistry In Gold | jewelry | **hand-made building** |  | -956, 359 |
| 95 | WillScot | storage rental | by the system | work an hour, have your car seen to, deliveries | 621, 2844 |
| 96 | Gelato Sweet Spot | ice cream | **hand-made building** |  | -1027, 329 |
| 97 | 600 Building | school | by the system | help out | -35, -2122 |
| 98 | (an office) | office | **hand-made building** |  | -183, 2645 |
| 99 | Big O Tires | tyres | **hand-made building** |  | -1424, 424 |
| 100 | Cappuccino Cottage | cafe | not yet | no building there | -763, 363 |
| 101 | Mexican Bar | restaurant | by the system | eat | -2931, 1037 |
| 102 | Salsa Mexican Food | fast food | **hand-made building** |  | -855, 358 |
| 103 | Pho Ca Dao | restaurant | **hand-made building** |  | -1904, 569 |
| 104 | United Oil | fuel | **hand-made building** |  | -2402, 862 |
| 105 | Carl's Jr. | fast food | **hand-made building** |  | 439, 2368 |
| 106 | Transformation Salon & Spa | hairdresser | **hand-made building** |  | -281, 309 |
| 107 | ampm | convenience | **hand-made building** |  | -1724, 435 |
| 108 | Walter Anderson | retail | **hand-made building** |  | -1094, 2192 |
| 109 | (a childcare) | childcare | **hand-made building** |  | -1094, 2193 |
| 110 | PP Cut & Shave | hairdresser | **hand-made building** |  | -1026, 321 |
| 111 | O'Reilly Auto Parts | car parts | **hand-made building** |  | -717, 365 |
| 112 | Mesa View Baptist Church | place of worship | by the system | light a candle, sit a while | -2613, 506 |
| 113 | Poway Fire Station 1 | fire station | **by hand** | the engines' hall with its roll-up door, the lobby and its counter, fitted out as the published guide has it; the outside after the aerial | -586, 629 |
| 114 | Poway Community Library | library | **by hand** | every public room, after its published photographs | -1032, 443 |
| 115 | Poway Powersports | motorcycle | **hand-made building** |  | 997, 336 |
| 116 | Ogden Cleaners | dry cleaning | **hand-made building** |  | -251, 529 |
| 117 | AO Nails & Lashes | beauty | **hand-made building** |  | 8, 312 |
| 118 | Poway Animal Hospital | veterinary | by the system | get patched up | -2915, 1041 |
| 119 | Rocket | convenience | **hand-made building** |  | -2404, 846 |
| 120 | Tutoring Club | prep school | **hand-made building** |  | -1026, 314 |
| 121 | Jersey Mike's Subs | fast food | by the system | eat | -2491, -2543 |
| 122 | KRC Rock | building materials | by the system | new clothes | -2947, 1078 |
| 123 | (an office) | office | **hand-made building** |  | -170, 2511 |
| 124 | Taco Taco | restaurant | **hand-made building** |  | -485, 61 |
| 125 | Costco car wash | car wash | by the system | work an hour, have your car seen to, deliveries | 252, 2751 |
| 126 | (plumber, in a house) | plumber | not yet | drawn as a house |  |
| 127 | Poway Heritage Museum | museum | **by hand** | the long room after a photograph; the gallery with its carved picture of the valley and the schoolroom, both guessed | -197, -1060 |
| 128 | Community Church of Poway | place of worship | by the system | light a candle, sit a while | -491, -32 |
| 129 | Five Guys | fast food | by the system | eat | -719, 428 |
| 130 | Ted's World of Arcade | amusement arcade | by the system | coffee | -3055, 936 |
| 131 | Poway Water | water | by the system | buy food | -293, 308 |
| 132 | Poway Bicycle | bicycle | by the system | new clothes | -2384, -2391 |
| 133 | Citibank | bank | **hand-made building** |  | -428, 425 |
| 134 | Pedder Chrysler Dodge Ram + Jeep of Poway | car | **hand-made building** |  | 281, 475 |
| 135 | Cricket Wireless | mobile phone | **hand-made building** |  | -484, 55 |
| 136 | Poway Cleaners | dry cleaning | by the system | change your jacket | -2494, -2535 |
| 137 | Floaties Swim School | sports centre | **hand-made building** |  | -963, 333 |
| 138 | Sunshine Salong & Spa | beauty | **hand-made building** |  | -1023, 309 |
| 139 | Advanced Care Veterinary Hospital | veterinary | **hand-made building** |  | -2430, 928 |
| 140 | (a dentist) | dentist | **hand-made building** |  | -496, 21 |
| 141 | Benni's Salon | hairdresser | **hand-made building** |  | -3050, 932 |
| 142 | Jiffy Lube | car repair | by the system | work an hour, have your car seen to, deliveries | -494, 634 |
| 143 | Silverado Liquor & Cigar | alcohol | by the system | buy a drink | -2496, -2529 |
| 144 | Manzanita Roasting Co | cafe | by the system | eat | -1125, -8039 |
| 145 | Poway's Irish Pub | pub | **hand-made building** |  | -666, 359 |
| 146 | Idego Coffee Roasters | cafe | **hand-made building** |  | -719, 434 |
| 147 | The Boba Co. | cafe | **hand-made building** |  | -297, 308 |
| 148 | Rose's Nails | beauty | by the system | a manicure | -2416, -2432 |
| 149 | Crossfit Unsung | fitness centre | **hand-made building** |  | -716, 345 |
| 150 | Sushi Roka Bar & Grill | restaurant | **hand-made building** |  | -502, 531 |
| 151 | (a dentist) | dentist | by the system | get patched up | -2547, 1069 |
| 152 | Mission Federal Credit Union | bank | **hand-made building** |  | -375, 429 |
| 153 | Kahoots | pet | **hand-made building** |  | -495, 245 |
| 154 | The Parlor Barber Shop | hairdresser | by the system | change your looks | -2498, -2523 |
| 155 | Chick-fil-A | fast food | **hand-made building** |  | -383, 365 |
| 156 | PW Mart | alcohol | by the system | buy a drink | -2612, 1078 |
| 157 | Thai Ladle | restaurant | **hand-made building** |  | -3043, 929 |
| 158 | Ross | department store | **hand-made building** |  | -87, 223 |
| 159 | Monique's Skin & Hair Salon | hairdresser | by the system | change your looks | -2388, -2387 |
| 160 | Jersey Mike's Subs | fast food | **hand-made building** |  | -719, 438 |
| 161 | Mainstream Bar & Grill | restaurant | **hand-made building** |  | -571, 528 |
| 162 | Friends of the Poway Library Bookstore | books | **hand-made building** |  | -1001, 458 |
| 163 | Pit Stop Sports Bar | bar | **hand-made building** |  | -1687, 428 |
| 164 | AutoZone | car parts | **hand-made building** |  | -573, 487 |
| 165 | Ace Tutoring | prep school | by the system | help out | -2423, -2438 |
| 166 | Poway Smoke Shop | tobacco | **hand-made building** |  | -302, 308 |
| 167 | Poway DMV | government | **hand-made building** |  | -469, 17 |
| 168 | Brigantine | restaurant | **hand-made building** |  | -490, 444 |
| 169 | Marines | government | **hand-made building** |  | -3037, 926 |
| 170 | Hampton Inn & Suites | hotel | **hand-made building** |  | 644, 2339 |
| 171 | ABC Apprenticeship Training | school | by the system | help out | 310, 2866 |
| 172 | Poway Social House | restaurant | **hand-made building** |  | -484, 38 |
| 173 | Ford repair | car repair | **hand-made building** |  | -1914, 389 |
| 174 | KFC | fast food | **hand-made building** |  | -2055, 589 |
| 175 | Chopsticks Chinese Cuisine | restaurant | by the system | eat | -2429, -2447 |
| 176 | Sherwin-Williams | paint | **hand-made building** |  | -108, 199 |
| 177 | Signature Dance Academy | dance | **hand-made building** |  | -1015, 301 |
| 178 | The Olde Carriage Tavern | bar | **hand-made building** |  | -1688, 441 |
| 179 | (a dentist) | dentist | **hand-made building** |  | -3030, 925 |
| 180 | Twin Peaks Cleaners | dry cleaning | by the system | change your jacket | -2434, -2451 |
| 181 | Eversun | beauty | **hand-made building** |  | -2983, 937 |
| 182 | Ichizen Sushi and Japanese Cuisine | restaurant | **hand-made building** |  | -719, 447 |
| 183 | (an audiologist) | audiologist | by the system | get patched up | -2393, -2384 |
| 184 | Lynch Dance Institute | dancing school | by the system | take a class | -2890, 1030 |
| 185 | La Michoacana | ice cream | **hand-made building** |  | -306, 308 |
| 186 | Costco Gasoline | fuel | **hand-made building** |  | -107, 2642 |
| 187 | Wells Fargo | bank | **hand-made building** |  | -496, 363 |
| 188 | Unique Ultrasound: Poway | clinic | by the system | get patched up | -2549, 2863 |
| 189 | (a kindergarten) | kindergarten | **hand-made building** |  | -972, 312 |
| 190 | Ai Sushi And Teriyaki | restaurant | by the system | eat | -2554, 2861 |
| 191 | Verizon GoWireless Poway | mobile phone | **hand-made building** |  | -428, 440 |
| 192 | Lumpia House | restaurant | **hand-made building** |  | -995, 300 |
| 193 | Pacific Pizza | restaurant | by the system | eat | -2439, -2456 |
| 194 | (a dentist) | dentist | by the system | get patched up | -2155, -4154 |
| 195 | Sunshine Spa | massage | **hand-made building** |  | -309, 310 |
| 196 | A Pawsitive Dog Spa | pet grooming | by the system | hold a puppy | -2894, 1005 |
| 197 | (an alternative) | alternative | by the system | get patched up | -2896, 999 |
| 198 | Pin Lu | massage | by the system | rest | -2898, 994 |
| 199 | U.S. Bank | bank | **hand-made building** |  | -568, 424 |
| 200 | FedEx Office | copyshop | **hand-made building** |  | -492, 560 |
| 201 | Little Caesars | fast food | **hand-made building** |  | -720, 453 |
| 202 | Wingstop | fast food | **hand-made building** |  | -613, 354 |
| 203 | Poway Honda | car | **hand-made building** |  | 192, 485 |
| 204 | Anytime Fitness | fitness centre | **hand-made building** |  | -3022, 921 |
| 205 | Kaminski's Bar & Grill | restaurant | **hand-made building** |  | -1874, 533 |
| 206 | The Original Pancake House | restaurant | by the system | eat | -2448, -2464 |
| 207 | Starbucks | cafe | by the system | eat | -2454, 2829 |
| 208 | Ryukyu Japan Karate Do | dojo | by the system | take a class | -2896, 987 |
| 209 | Roy's Cut Barber Shop | hairdresser | **hand-made building** |  | -313, 310 |
| 210 | Harney | restaurant | by the system | eat | -2900, 975 |
| 211 | Poway Post Office | post office | **by hand** | the porch with its boxes and the customers' room with its counter; the outside after photographs and the aerial, the room's contents guessed | -217, 226 |
| 212 | Kingdom Hall | place of worship | by the system | light a candle, sit a while | 1138, 476 |
| 213 | Boot Barn | clothes | **hand-made building** |  | -59, 234 |
| 214 | Shell | fuel | **hand-made building** |  | -608, 423 |
| 215 | Poway Sheriff Station | police | **by hand** | the lobby, its counter, a report room and an interview room, laid out as such stations are; the outside after the aerial | -1059, 534 |
| 216 | All star glass | car repair | **hand-made building** |  | -2191, 719 |
| 217 | AT&T | mobile phone | **hand-made building** |  | -2971, 932 |
| 218 | Trinity Baptist Church | place of worship | by the system | light a candle, sit a while | 1355, 454 |
| 219 | Paradise Sewing & Vacuum | fabric | **hand-made building** |  | -791, 295 |
| 220 | T-Mobile | mobile phone | **hand-made building** |  | -599, 540 |
| 221 | SO CAL Dance | dancing school | **hand-made building** |  | -3012, 916 |
| 222 | The UPS Store | post office | **hand-made building** |  | -720, 465 |
| 223 | Discovery Isle Preschool | school | by the system | help out | -2291, -2204 |
| 224 | Petco | veterinary | **hand-made building** |  | -616, 539 |
| 225 | Starbucks | cafe | **hand-made building** |  | -474, 251 |
| 226 | Walmart Supercenter | supermarket | **hand-made building** |  | -247, 98 |
| 227 | Star Nails & Spa | beauty | **hand-made building** |  | -778, 295 |
| 228 | Michaels | craft | **hand-made building** |  | -703, 541 |
| 229 | Ford | car | **hand-made building** |  | -1887, 421 |
| 230 | Poway Martial Arts | dojo | **hand-made building** |  | -765, 296 |
| 231 | Clarity Nails & Spa | beauty | **hand-made building** |  | -720, 473 |
| 232 | Bongiorno's New York Pizza | restaurant | **hand-made building** |  | -658, 328 |
| 233 | Ramada | hotel | **hand-made building** |  | -2442, 813 |
| 234 | Cully's Restaurant | restaurant | **hand-made building** |  | -741, 298 |
| 235 | Poway Performing Arts Theatre | theatre | **hand-made building** |  | -754, 296 |
| 236 | Mobil | fuel | by the system | fill up the car | -2514, -2428 |
| 237 | A New Twist | hairdresser | **hand-made building** |  | -735, 298 |
| 238 | (ice cream, in a house) | ice cream | not yet | drawn as a house |  |
| 239 | Pomerado Christian Church | place of worship | by the system | light a candle, sit a while | -1973, -4938 |
| 240 | Circle K | convenience | by the system | buy food | -2516, -2411 |
| 241 | Walmart Garden Center | garden centre | **hand-made building** |  | -293, 29 |
| 242 | Charlie's Barber | hairdresser | **hand-made building** |  | -728, 299 |
| 243 | Addy's Bistro | restaurant | **hand-made building** |  | 177, 2301 |
| 244 | Convenient Food Mart | convenience | **hand-made building** |  | -604, 438 |
| 245 | Carl's Jr. | fast food | by the system | eat | -2510, -2464 |
| 246 | Express Car Wash | car wash | **hand-made building** |  | -619, 446 |
| 247 | City Office Building | public building | **hand-made building** |  | -707, 659 |
| 248 | (an estate agent) | estate agent | **hand-made building** |  | -462, 251 |
| 249 | Nova Luna | fitness centre | **hand-made building** |  | -2997, 907 |
| 250 | Domino's | fast food | by the system | eat | -2455, 2869 |
| 251 | El Pollo Loco | fast food | **hand-made building** |  | -2482, 945 |
| 252 | Five Below | variety store | **hand-made building** |  | -41, 234 |
| 253 | (a dentist) | dentist | by the system | get patched up | -2336, 2934 |
| 254 | Discount Tire | tyres | **hand-made building** |  | -2029, 680 |
| 255 | (an optometrist) | optometrist | **hand-made building** |  | -634, 522 |
| 256 | Walgreens | chemist | **hand-made building** |  | -582, 333 |
| 257 | Ewing Outdoor Supply | building materials | by the system | new clothes | -2833, 1068 |
| 258 | Kohl's | department store | **hand-made building** |  | -1285, 2387 |
| 259 | Phenix Salon Suites Poway | hairdresser | **hand-made building** |  | -652, 521 |
| 260 | Massage Lux | massage | **hand-made building** |  | -2989, 902 |
| 261 | City Council Chambers | townhall | **by hand** | the lobby and the chamber, after its published photograph; the offices beside it: hall and counters | -666, 688 |
| 262 | Home depot Garden center | garden centre | **hand-made building** |  | -81, 2499 |
| 263 | Don's Liquor | alcohol | **hand-made building** |  | -721, 491 |
| 264 | Jack in the Box | fast food | **hand-made building** |  | -2503, 875 |
| 265 | cupCAKES a la Yola | bakery | **hand-made building** |  | -721, 498 |
| 266 | Ortho Mattress | bed | by the system | new clothes | -2525, -2357 |
| 267 | Jersey Mike's Subs | fast food | by the system | eat | -2357, 2940 |
| 268 | Dollar Tree | variety store | by the system | new clothes | -2631, 1023 |
| 269 | Kumeyaay Ipai Interpretive Center | museum | by the system | coffee | -1862, 658 |
| 270 | Heaven Salon | hairdresser | **hand-made building** |  | -2978, 896 |
| 271 | A C & D Pump Services Inc | pump repair | by the system | work, deliveries | 1127, 151 |
| 272 | 369 Ramen. Poke. Chinese. | restaurant | by the system | eat | -2607, 1003 |
| 273 | Abraxas Continuation High School | school | by the system | help out | -2444, -1608 |
| 274 | Tahkrai Thai | restaurant | by the system | eat | -2396, 2926 |
| 275 | Trader Joe's | supermarket | **hand-made building** |  | -28, 234 |
| 276 | AMC Poway 10 | cinema | **hand-made building** |  | -435, 597 |
| 277 | San Diego Optimum Pharmacy | pharmacy | by the system | buy bandages | -2401, 2910 |
| 278 | Midland Elementary School | school | by the system | help out | -214, -734 |
| 279 | Ding Tea | cafe | **hand-made building** |  | -641, 307 |
| 280 | Poway Christian School | school | by the system | help out | -2599, 126 |
| 281 | Little Miss Brewing | brewery | by the system | work an hour, have your car seen to, deliveries | -2403, 2905 |
| 282 | Trident Veterinary Hospital | veterinary | by the system | get patched up | -2423, 2865 |
| 283 | Round Table Pizza | restaurant | **hand-made building** |  | -333, 312 |
| 284 | Daycole's Flooring | flooring | **hand-made building** |  | -2968, 891 |
| 285 | Xtend Barre | fitness centre | by the system | work out | -2404, 2900 |
| 286 | (animal boarding, in a house) | animal boarding | not yet | drawn as a house |  |
| 287 | Invictus | dojo | **hand-made building** |  | -2905, 915 |
| 288 | Harbor Freight Tools | hardware | **hand-made building** |  | -441, 238 |
| 289 | Fish Delights | supermarket | **hand-made building** |  | -2963, 889 |
| 290 | The Burrito Factory | fast food | by the system | eat | -2408, 2886 |
| 291 | (a physiotherapist) | physiotherapist | **hand-made building** |  | -2531, 930 |
| 292 | San Diego Judo & Jiu Jitsu | dojo | by the system | take a class | -2410, 2882 |
| 293 | Ju Feng Yuan Dumpling Cafe | restaurant | by the system | eat | -2411, 2876 |
| 294 | Ferguson Waterworks (Poway) | trade | by the system | work an hour, have your car seen to, deliveries | -664, 2919 |
| 295 | (a physiotherapist) | physiotherapist | **hand-made building** |  | -2909, 904 |
| 296 | Board & Brew | fast food | **hand-made building** |  | -367, 499 |
| 297 | Mount Olive Lutheran Preschool | school | opens as something else | its building opens as church | 1081, 179 |
| 298 | Family Life Christian Fellowship Church | place of worship | by the system | light a candle, sit a while | -2599, 69 |
| 299 | Wells Fargo | bank | by the system | bank your money | -2519, -2235 |
| 300 | iLoveKickboxing.com | fitness centre | **hand-made building** |  | -2541, 930 |
| 301 | My Gym | indoor play | **hand-made building** |  | -2951, 884 |
| 302 | Christian Life Assembly | place of worship | by the system | light a candle, sit a while | 850, -1931 |
| 303 | Smart & Final | supermarket | by the system | buy food | -2676, 1026 |
| 304 | Chevron | fuel | **hand-made building** |  | -2532, 867 |
| 305 | Chevron | fuel | by the system | buy food | -2387, 2839 |
| 306 | Better Buzz Coffee Roasters | cafe | **hand-made building** |  | -2158, 683 |
| 307 | ExtraMile | convenience | by the system | buy food | -2396, 2809 |
| 308 | Sport Clips | hairdresser | **hand-made building** |  | -291, 538 |
| 309 | CorePower Yoga | fitness centre | by the system | work out | -2517, -2123 |
| 310 | Big 5 Sporting Goods | sports | **hand-made building** |  | -2134, 569 |
| 311 | Target | department store | by the system | new clothes | -2358, -2274 |
| 312 | Pure Grooming | pet grooming | **hand-made building** |  | -2941, 878 |
| 313 | Fire Station 3 | fire station | by the system | pay fines, deliveries | -2649, -1669 |
| 314 | (a dentist) | dentist | **hand-made building** |  | -335, 294 |
| 315 | Dollar Tree | variety store | **hand-made building** |  | -2137, 600 |
| 316 | Saint Michaels School | school | by the system | help out | -2182, -3966 |
| 317 | (a dentist) | dentist | **hand-made building** |  | -2550, 936 |
| 318 | The Habit Burger Grill | fast food | **hand-made building** |  | -367, 513 |
| 319 | Subway | fast food | **hand-made building** |  | -2139, 589 |
| 320 | Pina Smoothies | fast food | **hand-made building** |  | -2138, 545 |
| 321 | Lavender M Spa | massage | by the system | rest | -2739, 1015 |
| 322 | (an upholsterer) | upholsterer | by the system | work an hour, have your car seen to, deliveries | -2735, 1014 |
| 323 | Poway Fashion Hair | hairdresser | by the system | change your looks | -2717, 1013 |
| 324 | (a tailor) | tailor | by the system | change your jacket | -2722, 1013 |
| 325 | (an insurance) | insurance | opens as something else | its building opens as classroom | -2623, 87 |
| 326 | Distiller's Outlet | alcohol | by the system | buy a drink | -2707, 1012 |
| 327 | (a kindergarten) | kindergarten | **hand-made building** |  | -2933, 876 |
| 328 | Five Star Automotive Service Center | car repair | by the system | work an hour, have your car seen to, deliveries | -2616, 3 |
| 329 | Hair Salon | hairdresser | **hand-made building** |  | -335, 289 |
| 330 | Sushi Lounge | restaurant | by the system | eat | -2124, 662 |
| 331 | (a physiotherapist) | physiotherapist | **hand-made building** |  | -2548, 806 |
| 332 | The Coffee Bean & Tea Leaf | cafe | **hand-made building** |  | -2865, 898 |
| 333 | 1st Choice Pharmacy | pharmacy | **hand-made building** |  | -2549, 841 |
| 334 | Outback Steakhouse | restaurant | by the system | eat | -2515, -2098 |
| 335 | The Local Bite | fast food | by the system | eat | -2601, -60 |
| 336 | (a kindergarten) | kindergarten | **hand-made building** |  | -2925, 876 |
| 337 | (a dentist) | dentist | by the system | get patched up | -2050, -3932 |
| 338 | City Dragon | restaurant | **hand-made building** |  | -334, 286 |
| 339 | The Local Bottle Shop | convenience | by the system | buy food | -2603, -57 |
| 340 | Fancy Nails & Spa | beauty | **hand-made building** |  | -302, 541 |
| 341 | Serrano's Mexican Food | fast food | by the system | eat | -2440, -2299 |
| 342 | (a watchmaker) | watchmaker | **hand-made building** |  | -335, 283 |
| 343 | Ike's Love and Sandwiches | fast food | by the system | eat | -2435, -2295 |
| 344 | Poway Nails and Spa | beauty | **hand-made building** |  | -335, 281 |
| 345 | Studio Mani | beauty | by the system | change your looks | -2749, 971 |
| 346 | 7-Eleven | convenience | by the system | buy food | -2614, -196 |
| 347 | Valley Elementary School | school | by the system | help out | -1058, 690 |
| 348 | Mount Olive Lutheran Church | place of worship | by the system | light a candle, sit a while | 1046, 198 |
| 349 | (a dentist) | dentist | by the system | get patched up | -2750, 966 |
| 350 | ALDI | supermarket | **hand-made building** |  | -408, 235 |
| 351 | Ultra Fuel | convenience | **hand-made building** |  | -2611, 942 |
| 352 | Antonio's Auto Care | car repair | **hand-made building** |  | -2621, 942 |
| 353 | Genie Car Wash | car wash | by the system | work an hour, have your car seen to, deliveries | -2451, -2096 |
| 354 | Tikka Lounge | restaurant | **hand-made building** |  | -316, 545 |
| 355 | Baskin-Robbins | ice cream | **hand-made building** |  | -395, 560 |
| 356 | Ultra Fuel | fuel | **hand-made building** |  | -2608, 930 |
| 357 | Blossom Cafe | cafe | **hand-made building** |  | -2759, 946 |
| 358 | San Diego County Philatelic Library | library | **hand-made building** |  | -1208, 2193 |
| 359 | Subway | fast food | **hand-made building** |  | -329, 547 |
| 360 | The Home Depot | doityourself | **hand-made building** |  | 2, 2495 |
| 361 | Lele's Nails & Spa | beauty | **hand-made building** |  | -2916, 874 |
| 362 | USA Ninja Challenge - Poway, CA | fitness centre | **hand-made building** |  | -2909, 873 |
| 363 | (a music school) | music school | **hand-made building** |  | -2900, 871 |
| 364 | Lowe's Garden Center | garden centre | **hand-made building** |  | 207, 248 |
| 365 | Garden Road Elementary School | school | by the system | help out | 2183, 321 |
| 366 | In The Mix Yogurt | restaurant | **hand-made building** |  | -358, 269 |
| 367 | Impact Martial Arts | dojo | **hand-made building** |  | -344, 269 |
| 368 | (a tax advisor) | tax advisor | **hand-made building** |  | -351, 269 |
| 369 | Cell Phone Repair | electronics repair | **hand-made building** |  | -364, 269 |
| 370 | Starbucks | cafe | **hand-made building** |  | -389, 558 |
| 371 | Gurudwara San Diego | place of worship | by the system | light a candle, sit a while | -2881, 1157 |
| 372 | HomeGoods | houseware | **hand-made building** |  | 7, 225 |
| 373 | U.S. Bank | bank | **hand-made building** |  | -2819, 883 |
| 374 | Starbread | bakery | **hand-made building** |  | -2846, 855 |
| 375 | PostalAnnex+ | post office | **hand-made building** |  | -376, 266 |
| 376 | Poway Integrity Automotive | car repair | by the system | work an hour, have your car seen to, deliveries | -2634, -56 |
| 377 | Starbucks | cafe | opens as something else | its building opens as retail | -2400, -2266 |
| 378 | Pizza Studio | restaurant | **hand-made building** |  | -384, 557 |
| 379 | Hallmark | gift | **hand-made building** |  | -390, 266 |
| 380 | Winchell's Donut House | fast food | **hand-made building** |  | -2607, 804 |
| 381 | Ipo BBQ | fast food | **hand-made building** |  | -2613, 803 |
| 382 | Leslie's Pool Supplies | swimming pool | by the system | new clothes | -2423, -2138 |
| 383 | Jamba | fast food | **hand-made building** |  | -373, 555 |
| 384 | Ma's House | restaurant | **hand-made building** |  | -378, 555 |
| 385 | Joyee's Dumpling House | restaurant | **hand-made building** |  | -2816, 825 |
| 386 | Luna Grill | restaurant | by the system | eat | -2418, -2146 |
| 387 | Dunn-Edwards Paints | paint | **hand-made building** |  | -2716, 801 |
| 388 | Costco Food Court | food court | by the system | eat | 144, 2567 |
| 389 | Rosaria Pizza | restaurant | **hand-made building** |  | -2700, 802 |
| 390 | Planet Fitness | fitness centre | **hand-made building** |  | -2745, 801 |
| 391 | CVS Pharmacy | chemist | **hand-made building** |  | -2662, 791 |
| 392 | CFO | fuel | **hand-made building** |  | -2592, 869 |
| 393 | North Park Produce | supermarket | **hand-made building** |  | -2768, 807 |
| 394 | North Park Produce Bakery & Grill | fast food | **hand-made building** |  | -2790, 813 |
| 395 | Mickey Cafagna Community Center | community centre | **hand-made building** |  | -1212, 700 |
| 396 | Cold Stone Creamery | ice cream | by the system | eat | -2384, -2230 |
| 397 | Famous Footwear | shoes | by the system | new clothes | -2408, -2156 |
| 398 | Chase | bank | **hand-made building** |  | -2636, 868 |
| 399 | Mochinut | fast food | by the system | eat | -2385, -2221 |
| 400 | Circle K | convenience | **hand-made building** |  | -2615, 861 |
| 401 | Black Belt USA | dojo | by the system | take a class | -2399, -2164 |
| 402 | (a roofer) | roofer | **hand-made building** |  | -1540, 1704 |
| 403 | Ner Tamid Synagogue | place of worship | **hand-made building** |  | -2444, -3738 |
| 404 | (an optician) | optician | by the system | work, deliveries | -2389, -2174 |
| 405 | Warehouse | industrial | by the system | work an hour, have your car seen to, deliveries | -1419, 2962 |
| 406 | Great Clips | hairdresser | by the system | change your looks | -2385, -2215 |
| 407 | Saint Michael Catholic Church | place of worship | by the system | light a candle, sit a while | -2273, -3926 |
| 408 | Pomerado Elementary School | school | by the system | help out | -2715, 241 |
| 409 | Painted Rock Elementary School | school | by the system | help out | -280, -6176 |
| 410 | Burn Boot Camp | fitness centre | by the system | work out | -2380, -2191 |
| 411 | Costco | wholesale | **hand-made building** |  | 194, 2537 |
| 412 | Poway Community Swim Center | sports centre | by the system | work out | -1315, 741 |
| 413 | Twin Peaks Middle School | school | by the system | help out | 487, -2127 |
| 414 | Villa Capri | restaurant | by the system | eat | -2380, -2202 |
| 415 | Chaparral Elementary School | school | by the system | help out | -1484, -7075 |
| 416 | Lowe's | doityourself | **hand-made building** |  | 142, 228 |
| 417 | Saint Gabriel Catholic Church of Poway | place of worship | by the system | light a candle, sit a while | 56, -2292 |
| 418 | (a kindergarten) | kindergarten | by the system | help out | -2513, -3794 |
| 419 | Palomar UC San Diego Health Poway | hospital | by the system | get patched up | -1957, -4070 |
| 420 | Meadowbrook Middle School | school | by the system | help out | -2833, -561 |
| 421 | Tierra Bonita Elementary School | school | by the system | help out | 483, -2325 |
| 422 | The Lookout at Lake Poway | cafe | **hand-made building** |  | 2019, -5164 |
| 423 | Poway High School | school | **by hand** | the campus: classrooms, halls, gym | 850, -4304 |

## Round it, the most seen first

| | Place | What it is | State | In the game | x, z |
|---|---|---|---|---|---|
| 1 | Oggi's Pizza and Brewing Co. | restaurant | **hand-made building** |  | -5121, -610 |
| 2 | California Fish Grill | fast food | **hand-made building** |  | -4439, -2131 |
| 3 | Olive Garden | restaurant | **hand-made building** |  | -4430, -2046 |
| 4 | The Kebab Shop | fast food | **hand-made building** |  | -4437, -2143 |
| 5 | Soapy Joe's | car wash | by the system | work an hour, have your car seen to, deliveries | -5718, 1381 |
| 6 | Huntington Learning Center | prep school | by the system | help out | -5104, -719 |
| 7 | James Coffee | cafe | by the system | eat | -5113, -710 |
| 8 | Chipotle | fast food | **hand-made building** |  | -4442, -2167 |
| 9 | Salon Ardor | hairdresser | **hand-made building** |  | -5119, -1951 |
| 10 | All Day Pet Hospital | veterinary | **hand-made building** |  | -5071, -614 |
| 11 | Sammy's Woodfire Pizza and Grille | restaurant | by the system | eat | -5770, 2623 |
| 12 | 7-Eleven | convenience | **hand-made building** |  | -5327, -272 |
| 13 | Mission Federal Credit Union | bank | by the system | bank your money | -5784, 2700 |
| 14 | Handel's Homemade Ice Cream Carmel Mountain | restaurant | **hand-made building** |  | -4454, -2203 |
| 15 | Rubio's | fast food | **hand-made building** |  | -3963, -6106 |
| 16 | Rubio's | fast food | by the system | eat | -5780, 2608 |
| 17 | Presotea | cafe | by the system | eat | -3704, -7141 |
| 18 | Blue Orchid Spa | massage | **hand-made building** |  | -5113, -1949 |
| 19 | (a dentist) | dentist | **hand-made building** |  | -5069, -622 |
| 20 | LifeBridge Church | place of worship | by the system | light a candle, sit a while | -4209, -8135 |
| 21 | Firestone | car repair | **hand-made building** |  | -3944, -6161 |
| 22 | Navy Federal Credit Union | bank | by the system | bank your money | -3717, -7034 |
| 23 | Chroma Nails Lounge & Spa | beauty | **hand-made building** |  | -4457, -2187 |
| 24 | Swift Repairs | electronics repair | **hand-made building** |  | -5109, -1947 |
| 25 | (an optician) | optician | **hand-made building** |  | -4458, -2171 |
| 26 | Chevron | fuel | by the system | fill up the car | -5153, -1887 |
| 27 | Zen Modern Asian Bistro | restaurant | **hand-made building** |  | -5339, -277 |
| 28 | Meats & Eats | deli | **hand-made building** |  | -3966, -6098 |
| 29 | Footwear etc. | shoes | **hand-made building** |  | -3941, -6169 |
| 30 | California Pizza Kitchen | restaurant | **hand-made building** |  | -4370, -2180 |
| 31 | Circle K | convenience | by the system | buy food | -3718, -6993 |
| 32 | Krispy Kreme | fast food | **hand-made building** |  | -4446, -1990 |
| 33 | Submarina | fast food | by the system | eat | -3714, -7141 |
| 34 | Public House | restaurant | by the system | eat | -5801, 2703 |
| 35 | (a dentist) | dentist | **hand-made building** |  | -5105, -1945 |
| 36 | Mobil | fuel | by the system | fill up the car, buy food | -3718, -6986 |
| 37 | Burros and Fries | restaurant | by the system | eat | -5733, 1365 |
| 38 | Sleep Number | bed | **hand-made building** |  | -4520, -2117 |
| 39 | DHL | post office | **hand-made building** |  | -5072, -641 |
| 40 | Starbucks | cafe | by the system | eat | -4230, -8086 |
| 41 | (a physiotherapist) | physiotherapist | **hand-made building** |  | -5073, -647 |
| 42 | New York Bagels & Café | fast food | **hand-made building** |  | -3951, -6066 |
| 43 | JD Non-Toxic Nail Spa | beauty | **hand-made building** |  | -3968, -6090 |
| 44 | Jack in the Box | fast food | by the system | eat | -5071, -1995 |
| 45 | Stitch Veterinary Urgent Care and Surgery | veterinary | by the system | get patched up | -5833, 2725 |
| 46 | 7-Eleven | convenience | **hand-made building** |  | -5093, -1933 |
| 47 | Prime Smoke & Vape | tobacco | **hand-made building** |  | -3970, -6086 |
| 48 | 76 | fuel | by the system | buy food | -4370, -7090 |
| 49 | Chevron | fuel | by the system | buy food | -4437, -7029 |
| 50 | Cotijas Taco Shop | fast food | by the system | eat | -3727, -7141 |
| 51 | (a tailor) | tailor | by the system | change your jacket | -3741, -7113 |
| 52 | (a tax advisor) | tax advisor | by the system | work, deliveries | -3743, -7108 |
| 53 | Carmel Mountain Ranch Branch Library | library | **hand-made building** |  | -3623, -2398 |
| 54 | 24 Hour Fitness | fitness centre | **hand-made building** |  | -4990, -2008 |
| 55 | Lumiere Salon | hairdresser | by the system | change your looks | -3741, -7118 |
| 56 | Impact-X | fitness centre | **hand-made building** |  | -5072, -658 |
| 57 | The Good Feet Store | shop | **hand-made building** |  | -4534, -2040 |
| 58 | (a dentist) | dentist | by the system | get patched up | -5833, 2714 |
| 59 | (a dentist) | dentist | **hand-made building** |  | -5323, -303 |
| 60 | Cherry Blossom Spa & Foot Reflexology | massage | by the system | rest | -3748, -7102 |
| 61 | Baskin-Robbins | ice cream | **hand-made building** |  | -4541, -2045 |
| 62 | (art, in a house) | art | not yet | drawn as a house |  |
| 63 | Epic Wings N' Things | fast food | **hand-made building** |  | -3677, -2505 |
| 64 | Giant Pizza NY Style Halal Food | restaurant | **hand-made building** |  | -3973, -6078 |
| 65 | Cafe Luna | cafe | **hand-made building** |  | -4454, -1933 |
| 66 | Evans Tire | tyres | **hand-made building** |  | -5042, -2000 |
| 67 | Nova Nail Spa | beauty | **hand-made building** |  | -5061, -675 |
| 68 | Comerica Bank | bank | **hand-made building** |  | -4417, -2282 |
| 69 | Shell | fuel | by the system | fill up the car, buy food | -2372, -6467 |
| 70 | Conways Irish Pub | bar | **hand-made building** |  | -4462, -1934 |
| 71 | Stir Fresh Mongolian Grill | restaurant | by the system | eat | -3736, -7241 |
| 72 | The Nail Lounge & Spa | beauty | **hand-made building** |  | -5319, -311 |
| 73 | Arco | fuel | by the system | buy food | -5734, 1316 |
| 74 | Sombrero Mexican Food | fast food | **hand-made building** |  | -4471, -1935 |
| 75 | SalonCentric | hairdresser supply | **hand-made building** |  | -5042, -699 |
| 76 | Sesame Donuts | fast food | **hand-made building** |  | -4480, -1935 |
| 77 | Fred Astaire | dance | **hand-made building** |  | -3674, -2515 |
| 78 | Quick Wok | restaurant | **hand-made building** |  | -5048, -686 |
| 79 | Kangnam Korean BBQ | restaurant | by the system | eat | -3757, -7084 |
| 80 | HINAR Dessert Bar & Cafe | cafe | by the system | eat | -5836, 2696 |
| 81 | Hair Dynamics | hairdresser | **hand-made building** |  | -5043, -691 |
| 82 | Russian School of Mathematics | prep school | **hand-made building** |  | -5313, -320 |
| 83 | Denny's | restaurant | **hand-made building** |  | -3893, -6229 |
| 84 | Broken Yolk Cafe | restaurant | **hand-made building** |  | -4339, -2158 |
| 85 | (repair, in a house) | repair | not yet | drawn as a house |  |
| 86 | Penasquitos Christian Preschool | school | **hand-made building** |  | -5391, -2007 |
| 87 | ampm | convenience | by the system | buy food | -5731, 1286 |
| 88 | Subway | fast food | **hand-made building** |  | -4489, -1935 |
| 89 | Shell Service Center | car repair | by the system | work an hour, have your car seen to, deliveries | -2372, -6452 |
| 90 | Mimosa Nails & Spa | beauty | **hand-made building** |  | -3671, -2522 |
| 91 | Sushi Gato | restaurant | **hand-made building** |  | -4416, -2302 |
| 92 | Passport Health Rancho Bernardo Travel Clinic | clinic | **hand-made building** |  | -3971, -6187 |
| 93 | Hope United Methodist Church in Rancho Bernardo | place of worship | **hand-made building** |  | -3873, -6006 |
| 94 | Trader Joe's | supermarket | **hand-made building** |  | -3735, -2433 |
| 95 | Shell | convenience | by the system | buy food | -2381, -6447 |
| 96 | Sherwin-Williams | paint | **hand-made building** |  | -3749, -2457 |
| 97 | (an office) | office | **hand-made building** |  | -5418, -184 |
| 98 | L&L Hawaiian Barbecue | fast food | **hand-made building** |  | -3759, -2462 |
| 99 | Nékter Juice Bar | fast food | **hand-made building** |  | -3764, -2465 |
| 100 | Sushi Kyodai | restaurant | **hand-made building** |  | -3666, -2528 |
| 101 | Arco | fuel | by the system | fill up the car, buy food | -3715, -6920 |
| 102 | Flippin' Pizza | fast food | **hand-made building** |  | -3768, -2467 |
| 103 | RB Center | commercial | not yet | no sort of room for it yet | -3646, -6920 |
| 104 | (a jeweller) | jeweller | **hand-made building** |  | -3772, -2469 |
| 105 | Soma | clothes | **hand-made building** |  | -3785, -2480 |
| 106 | Delhi Kitchen | restaurant | **hand-made building** |  | -3776, -2471 |
| 107 | (an estate agent) | estate agent | by the system | work, deliveries | -3637, -6921 |
| 108 | Peñasquitos Lutheran Church | place of worship | **hand-made building** |  | -5404, -1993 |
| 109 | Valvoline | car repair | by the system | work an hour, have your car seen to, deliveries | -2455, -6531 |
| 110 | Jessie's Bake Shop | bakery | **hand-made building** |  | -3663, -2534 |
| 111 | Chico's | clothes | **hand-made building** |  | -3735, -2412 |
| 112 | ATA Black Belt Academy | dojo | by the system | take a class | -5852, 2693 |
| 113 | Scripps Clinic Rancho Bernardo | clinic | **hand-made building** |  | -3985, -3203 |
| 114 | Best Pizza and Brew | restaurant | **hand-made building** |  | -4533, -1987 |
| 115 | (a lawyer) | lawyer | **hand-made building** |  | -4320, -6584 |
| 116 | The Stand | restaurant | **hand-made building** |  | -3783, -2565 |
| 117 | Mission Federal Credit Union | bank | by the system | bank your money | -3766, -6996 |
| 118 | Starbucks | cafe | **hand-made building** |  | -4553, -2120 |
| 119 | Chase | bank | **hand-made building** |  | -3818, -2497 |
| 120 | Yesenia’s Mexican Food | restaurant | **hand-made building** |  | -3662, -2540 |
| 121 | Chevron | fuel | **hand-made building** |  | -4500, -1901 |
| 122 | Ila Dance Academy | dancing school | by the system | take a class | -3770, -7079 |
| 123 | FedEx Office | copyshop | by the system | work, deliveries | -3767, -6982 |
| 124 | Hand & Stone | massage | by the system | rest | -5859, 2694 |
| 125 | Shiraz Persian Cuisine | restaurant | **hand-made building** |  | -3312, -3586 |
| 126 | Goodwill | charity | by the system | new clothes | -2209, -4625 |
| 127 | Kung Fu Tea | cafe | **hand-made building** |  | -4532, -1975 |
| 128 | Mostra Coffee | cafe | **hand-made building** |  | -3780, -2573 |
| 129 | Champagne French Bakery Cafe | bakery | **hand-made building** |  | -3739, -2400 |
| 130 | (a dentist) | dentist | **hand-made building** |  | -3661, -2548 |
| 131 | Firestone | car repair | **hand-made building** |  | -3970, -6036 |
| 132 | Urban Thai | restaurant | **hand-made building** |  | -4532, -1962 |
| 133 | See's Candies | confectionery | **hand-made building** |  | -3778, -2581 |
| 134 | Cresta Bella | apartment | not yet | no sort of room for it yet | -5322, -1749 |
| 135 | Dragon | restaurant | **hand-made building** |  | -3661, -2553 |
| 136 | Charm | restaurant | by the system | eat | -4215, -8024 |
| 137 | The UPS Store | post office | by the system | pay fines, deliveries | -5866, 2690 |
| 138 | Strength Spa | massage | **hand-made building** |  | -5108, -5327 |
| 139 | (a music school) | music school | by the system | help out | -3778, -7078 |
| 140 | Fantastic Sams | hairdresser | **hand-made building** |  | -3662, -2559 |
| 141 | Hope Christian Preschool | school | **hand-made building** |  | -3895, -5970 |
| 142 | Greek Corner Cafe | restaurant | **hand-made building** |  | -3731, -2363 |
| 143 | Happy Nails and Spa | beauty | by the system | a manicure | -5873, 2691 |
| 144 | Petco | pet | **hand-made building** |  | -4541, -2345 |
| 145 | (an office) | office | **hand-made building** |  | -5561, -316 |
| 146 | Shoe Repair | shoe repair | **hand-made building** |  | -3737, -2366 |
| 147 | Rancho Bernardo Branch Library | library | opens as something else | its building opens as classroom | -3762, -7179 |
| 148 | Brother’s Barber Shop | hairdresser | by the system | change your looks | -4608, 1616 |
| 149 | Sky Brows Threading Salon | beauty | by the system | change your looks | -3781, -7072 |
| 150 | Rubio's | fast food | **hand-made building** |  | -3869, -2592 |
| 151 | Karate | dojo | **hand-made building** |  | -3741, -2368 |
| 152 | Ulta Beauty | beauty | **hand-made building** |  | -4560, -1990 |
| 153 | The Jerry Peterson Friends of the Library Bookshop | books | opens as something else | its building opens as classroom | -3767, -7167 |
| 154 | Study Room #1 | study room | by the system | help out | -3764, -7185 |
| 155 | Marco's Pizza | fast food | by the system | eat | -4201, -8022 |
| 156 | (a tax advisor) | tax advisor | **hand-made building** |  | -3746, -2370 |
| 157 | Study Room #2 | study room | by the system | help out | -3765, -7187 |
| 158 | Be Yoga Welness | fitness centre | by the system | work out | -3784, -7074 |
| 159 | Study Room #3 | study room | by the system | help out | -3765, -7190 |
| 160 | Epic Wine and Spirits | alcohol | by the system | buy a drink | -4622, 1608 |
| 161 | uBreakiFix | electronics repair | **hand-made building** |  | -3752, -2373 |
| 162 | Yoga Six | fitness centre | by the system | work out | -5885, 2692 |
| 163 | ampm | convenience | by the system | buy food | -3723, -6896 |
| 164 | (a company) | company | **hand-made building** |  | -5341, -5679 |
| 165 | Planet Ranch Spa | massage | by the system | rest | -3788, -7072 |
| 166 | (a company) | company | by the system | work, deliveries | -4742, -7081 |
| 167 | Jared | jewelry | **hand-made building** |  | -3899, -2539 |
| 168 | Edelweiss Bakery | bakery | by the system | eat | -4190, -8018 |
| 169 | House of Black | cafe | **hand-made building** |  | -4622, 1645 |
| 170 | (insurance, in a house) | insurance | not yet | drawn as a house |  |
| 171 | Habit Burger & Grill | fast food | **hand-made building** |  | -3880, -2595 |
| 172 | Saint Bartholomews Episcopal Church | place of worship | by the system | light a candle, sit a while | -2015, -5388 |
| 173 | Duff’s Doggz | fast food | not yet | no building there | -3666, -2596 |
| 174 | Bernardo Pines Gym | fitness centre | by the system | work out | -3811, -8141 |
| 175 | Athleta | clothes | **hand-made building** |  | -3761, -2375 |
| 176 | Carl's Jr. | fast food | **hand-made building** |  | -3783, -6321 |
| 177 | KidStrong | fitness centre | **hand-made building** |  | -4060, -5741 |
| 178 | Darbar Fine Indian Cuisine | restaurant | **hand-made building** |  | -4066, -5728 |
| 179 | Pho Huang Express | restaurant | **hand-made building** |  | -4054, -5756 |
| 180 | (a dentist) | dentist | **hand-made building** |  | -4069, -5722 |
| 181 | Eye Level Learning Center | prep school | **hand-made building** |  | -4629, 1642 |
| 182 | Mission Federal Credit Union | bank | **hand-made building** |  | -4294, -2165 |
| 183 | RB Sushi | restaurant | **hand-made building** |  | -4073, -5715 |
| 184 | Tutu School | dancing school | **hand-made building** |  | -4041, -5779 |
| 185 | (a healthcare) | healthcare | by the system | get patched up | -4198, -6789 |
| 186 | 7-Eleven | convenience | **hand-made building** |  | -3753, -6289 |
| 187 | Einstein Bros. Bagels | fast food | by the system | eat | -2251, -4662 |
| 188 | Bosmar Spa | massage | **hand-made building** |  | -4037, -5786 |
| 189 | (an insurance) | insurance | **hand-made building** |  | -4634, 1641 |
| 190 | (a dentist) | dentist | **hand-made building** |  | -4013, -5804 |
| 191 | Japanese Auto Care | car repair | **hand-made building** |  | -4031, -6112 |
| 192 | 7-Eleven | convenience | **hand-made building** |  | -5204, -4989 |
| 193 | San Diego City Fire Station 42 | fire station | **hand-made building** |  | -3583, -2536 |
| 194 | 3CAT | vacant | not yet | no sort of room for it yet | -4035, -5792 |
| 195 | Dressed 2 Dance | dancing school | **hand-made building** |  | -4085, -5689 |
| 196 | Pac Trust Bank | bank | **hand-made building** |  | -3766, -6632 |
| 197 | Bank of America | bank | **hand-made building** |  | -3694, -6623 |
| 198 | Gardenia Spa | massage | **hand-made building** |  | -4086, -5681 |
| 199 | LaBelle Nail Boutique | beauty | **hand-made building** |  | -4640, 1641 |
| 200 | Fitness Together | fitness centre | **hand-made building** |  | -4087, -5676 |
| 201 | Circulation Desk | reception desk | not yet | no sort of room for it yet | -3779, -7179 |
| 202 | (a company) | company | by the system | work, deliveries | -4745, -7062 |
| 203 | Champelly | hairdresser | **hand-made building** |  | -4088, -5668 |
| 204 | Boba Cafe Drive-Thru | kiosk | **hand-made building** |  | -3795, -6346 |
| 205 | New Waves Scrubs | clothes | **hand-made building** |  | -4089, -5661 |
| 206 | (an office) | office | **hand-made building** |  | -5586, -237 |
| 207 | Staples | stationery | **hand-made building** |  | -4556, -2303 |
| 208 | Ivy Leaf Education Center | educational institution | **hand-made building** |  | -4008, -5821 |
| 209 | Mendocino Farms | restaurant | by the system | eat | -5864, 2589 |
| 210 | CVS Pharmacy | chemist | **hand-made building** |  | -3349, -3416 |
| 211 | (an engineer) | engineer | **hand-made building** |  | -3848, -6357 |
| 212 | Domino's | fast food | **hand-made building** |  | -5209, -4984 |
| 213 | F45 Training | fitness centre | **hand-made building** |  | -4607, -2035 |
| 214 | Señor Tequero | fast food | **hand-made building** |  | -4647, 1639 |
| 215 | Fish District | fast food | **hand-made building** |  | -3892, -2598 |
| 216 | The Baked Bear | ice cream | **hand-made building** |  | -4374, -2321 |
| 217 | (a company) | company | **hand-made building** |  | -5474, -301 |
| 218 | (a kindergarten) | kindergarten | by the system | help out | -5805, 1357 |
| 219 | Barons Market | supermarket | by the system | buy food | -3801, -7057 |
| 220 | Bernardo Winery | bar | not yet | drawn as a house | -1128, -8100 |
| 221 | San Diego County Credit Union | bank | **hand-made building** |  | -3834, -3048 |
| 222 | (a healthcare) | healthcare | by the system | get patched up | -4222, -6820 |
| 223 | (an alternative) | alternative | **hand-made building** |  | -3854, -6359 |
| 224 | Mount Woodson Elementary School | school | by the system | help out | 7230, -8006 |
| 225 | Sunny Scoops | ice cream | **hand-made building** |  | -3403, -3640 |
| 226 | Digital Memory Lab | hackerspace | opens as something else | its building opens as classroom | -3783, -7181 |
| 227 | Poway Jewelry and Loan | pawnbroker | **hand-made building** |  | -4655, 1637 |
| 228 | Chase | bank | by the system | bank your money | -3676, -6692 |
| 229 | (a dentist) | dentist | by the system | get patched up | -5805, 1352 |
| 230 | Victor's Kafe | restaurant | **hand-made building** |  | -5216, -4979 |
| 231 | Papa John's | fast food | by the system | eat | -5787, 1260 |
| 232 | U.S. Bank | bank | by the system | bank your money | -3749, -6712 |
| 233 | Starbucks | cafe | **hand-made building** |  | -3779, -2368 |
| 234 | (a music school) | music school | by the system | help out | -5789, 1252 |
| 235 | Control Fitness Pilates | fitness centre | by the system | work out | -3802, -7067 |
| 236 | Royal Flowers & Events | florist | by the system | new clothes | -5790, 1244 |
| 237 | Phil's BBQ | restaurant | by the system | eat | -4293, -7094 |
| 238 | (a music school) | music school | **hand-made building** |  | -3403, -3649 |
| 239 | Sonesta ES Suites | hotel | **hand-made building** |  | -3773, -3320 |
| 240 | Polished Beauty Bar | beauty | **hand-made building** |  | -3995, -5849 |
| 241 | Floor & Decor | flooring | **hand-made building** |  | -5063, -1835 |
| 242 | (a dentist) | dentist | **hand-made building** |  | -4661, 1635 |
| 243 | Kim Nails | beauty | by the system | a manicure | -5806, 1347 |
| 244 | Cornerstone Home Lending | money lender | **hand-made building** |  | -3861, -6361 |
| 245 | (a financial advisor) | financial advisor | **hand-made building** |  | -3849, -6366 |
| 246 | The Cork and Craft | restaurant | by the system | eat | -4757, -7031 |
| 247 | National Weather Service - San Diego, CA | government | by the system | pay fines, deliveries | -4466, -6884 |
| 248 | Angelika Film Center & Cafe | cinema | **hand-made building** |  | -4382, -2360 |
| 249 | (a dentist) | dentist | **hand-made building** |  | -3988, -6265 |
| 250 | Mama Cella's | restaurant | **hand-made building** |  | -3747, -6310 |
| 251 | CVS Pharmacy | pharmacy | by the system | buy bandages | -4156, -8001 |
| 252 | Champion Lock & Safe | key cutter | **hand-made building** |  | -3726, -6570 |
| 253 | Rancho Viejo | restaurant | **hand-made building** |  | -3986, -5857 |
| 254 | Nutmeg Boutique | clothes | by the system | new clothes | -5807, 1342 |
| 255 | Dot to Dot Atelier | cooking school | **hand-made building** |  | -3403, -3658 |
| 256 | Californias Taco Shop | restaurant | **hand-made building** |  | -5223, -4975 |
| 257 | BevMo! | alcohol | **hand-made building** |  | -4599, -1998 |
| 258 | Grand Journeys | travel agency | by the system | work, deliveries | -3806, -7064 |
| 259 | (a dentist) | dentist | **hand-made building** |  | -3643, -6613 |
| 260 | (an estate agent) | estate agent | **hand-made building** |  | -3856, -6367 |
| 261 | Clear Choice | hearing aids | **hand-made building** |  | -3977, -5865 |
| 262 | (a doctors) | doctors | **hand-made building** |  | -3865, -6362 |
| 263 | Refresh Coffee | cafe | **hand-made building** |  | -5434, -347 |
| 264 | Budget | car rental | by the system | work, deliveries | -4113, -5863 |
| 265 | Sonesta ES Suites Carmel Mountain | hotel | **hand-made building** |  | -4581, -1911 |
| 266 | (a dentist) | dentist | **hand-made building** |  | -3981, -6266 |
| 267 | Party City | party | **hand-made building** |  | -4606, -2019 |
| 268 | Cell Phone Repair | mobile phone | by the system | a new number | -4694, 1595 |
| 269 | Colony Cleaners & Tailors | dry cleaning | **hand-made building** |  | -3789, -2365 |
| 270 | Pro Barber | hairdresser | **hand-made building** |  | -3971, -5870 |
| 271 | (a dentist) | dentist | **hand-made building** |  | -3868, -6363 |
| 272 | Los Peñasquitos Elementary School | school | by the system | help out | -5806, -1072 |
| 273 | Avis | car rental | by the system | work, deliveries | -4107, -5863 |
| 274 | Dance & Company Performing Arts Studio | dance | **hand-made building** |  | -3403, -3667 |
| 275 | (an estate agent) | estate agent | **hand-made building** |  | -5159, -278 |
| 276 | Los Primos | fast food | **hand-made building** |  | -3744, -6315 |
| 277 | Skin by Nesrin | beauty | by the system | change your looks | -3809, -7061 |
| 278 | San Diego Blood Bank | blood donation | by the system | get patched up | -5804, 1318 |
| 279 | TJ Maxx | department store | **hand-made building** |  | -4566, -2259 |
| 280 | (an alternative) | alternative | **hand-made building** |  | -5228, -4971 |
| 281 | Tae Kwon Do | dojo | **hand-made building** |  | -4677, 1631 |
| 282 | Ivy Park at Sabre Springs | social facility | **hand-made building** |  | -3950, 1454 |
| 283 | RB Medical Dental Building | commercial | not yet | no sort of room for it yet | -3855, -6371 |
| 284 | (a doctors) | doctors | by the system | get patched up | -4208, -6836 |
| 285 | San Rafael Catholic Church | place of worship | by the system | light a candle, sit a while | -3882, -7403 |
| 286 | Nutmeg Bakery & Cafe | cafe | by the system | eat | -5808, 1327 |
| 287 | (an accountant) | accountant | **hand-made building** |  | -3871, -6364 |
| 288 | (an estate agent) | estate agent | **hand-made building** |  | -3861, -6369 |
| 289 | Fandory Factory | educational institution | **hand-made building** |  | -3631, -6613 |
| 290 | Starbucks | cafe | **hand-made building** |  | -2459, -6382 |
| 291 | (a photographer) | photographer | by the system | new clothes | -3815, -7046 |
| 292 | (a dentist) | dentist | **hand-made building** |  | -3874, -6364 |
| 293 | (an optometrist) | optometrist | by the system | get patched up | -5798, 1280 |
| 294 | Chicken Charlie's Table | restaurant | **hand-made building** |  | -2525, -6426 |
| 295 | Thai2You | restaurant | **hand-made building** |  | -5231, -4968 |
| 296 | RB Donuts | fast food | **hand-made building** |  | -3742, -6320 |
| 297 | (a dentist) | dentist | **hand-made building** |  | -3854, -6376 |
| 298 | Sprouts Farmers Market | supermarket | by the system | buy food | -2186, -4803 |
| 299 | Odies Grooming | pet grooming | **hand-made building** |  | -5233, -4967 |
| 300 | (a dentist) | dentist | **hand-made building** |  | -3866, -6372 |
| 301 | (a consulting) | consulting | **hand-made building** |  | -3990, -6282 |
| 302 | McDonald's | fast food | **hand-made building** |  | -3854, -2425 |
| 303 | (a dentist) | dentist | **hand-made building** |  | -3842, -6387 |
| 304 | VIP MedSpa Clinic | beauty | **hand-made building** |  | -3983, -6279 |
| 305 | Vons | supermarket | by the system | buy food | -5931, 2719 |
| 306 | (an alternative) | alternative | **hand-made building** |  | -3846, -6384 |
| 307 | (an alternative) | alternative | by the system | get patched up | -3816, -7055 |
| 308 | Costco | wholesale | **hand-made building** |  | -4040, -3047 |
| 309 | Meenal’s Academy of Performing Arts - MAPA | dance | **hand-made building** |  | -5235, -4965 |
| 310 | CAVA | restaurant | **hand-made building** |  | -4356, -2317 |
| 311 | Golden Spoon | fast food | by the system | eat | -3820, -7037 |
| 312 | Happy Tune Music Studio | musical instrument | **hand-made building** |  | -3644, -6586 |
| 313 | Albertsons | supermarket | **hand-made building** |  | -2477, -6390 |
| 314 | Jack in the Box | fast food | by the system | eat | -3762, -6375 |
| 315 | (an optometrist) | optometrist | **hand-made building** |  | -3950, -2222 |
| 316 | McDonald's | fast food | **hand-made building** |  | -4074, -5884 |
| 317 | Dairy Queen | fast food | **hand-made building** |  | -3945, -2217 |
| 318 | (a dentist) | dentist | **hand-made building** |  | -3860, -6378 |
| 319 | Robert's Jalapeños | fast food | **hand-made building** |  | -3940, -2211 |
| 320 | Ginza Sushi | restaurant | **hand-made building** |  | -3738, -6328 |
| 321 | VIP Nails Spa | beauty | **hand-made building** |  | -3935, -2206 |
| 322 | (a dentist) | dentist | **hand-made building** |  | -3979, -6281 |
| 323 | Rancho Bernardo Pet Hospital | veterinary | **hand-made building** |  | -3966, -5897 |
| 324 | Rancho Bernardo Post Office | post office | **hand-made building** |  | -3646, -6280 |
| 325 | Village Mail and Move | postal | **hand-made building** |  | -2524, -6415 |
| 326 | (a therapist) | therapist | **hand-made building** |  | -3964, -6273 |
| 327 | Supercuts | hairdresser | **hand-made building** |  | -3930, -2200 |
| 328 | (an alternative) | alternative | **hand-made building** |  | -3985, -6285 |
| 329 | (a lawyer) | lawyer | **hand-made building** |  | -3968, -6276 |
| 330 | Rancho Bernardo Annex Post Office | post office | by the system | pay fines, deliveries | -3738, -6801 |
| 331 | (a dentist) | dentist | **hand-made building** |  | -3923, -2192 |
| 332 | Boto Sushi | restaurant | **hand-made building** |  | -3916, -2182 |
| 333 | Westside Cleaners & Laundry | laundry | **hand-made building** |  | -5240, -4962 |
| 334 | Oi Asian Fusion | restaurant | **hand-made building** |  | -3925, -2197 |
| 335 | Cindy's Nails | beauty | opens as something else | its building opens as asian, pharmacy, pizza | -4105, -8003 |
| 336 | Shell | fuel | **hand-made building** |  | -3833, -2797 |
| 337 | Instant Replay | bar | by the system | eat | -4100, -8002 |
| 338 | (a dentist) | dentist | **hand-made building** |  | -3973, -6280 |
| 339 | (a healthcare) | healthcare | **hand-made building** |  | -3854, -6385 |
| 340 | American Cancer Discovery Shop | second hand | **hand-made building** |  | -3620, -6605 |
| 341 | UCSD Rancho Bernardo Research Clinic | research | **hand-made building** |  | -3851, -6390 |
| 342 | (a dentist) | dentist | **hand-made building** |  | -3864, -6380 |
| 343 | Hometown Taste | restaurant | **hand-made building** |  | -3737, -6340 |
| 344 | United States Post Office | post office | **hand-made building** |  | -4367, -2544 |
| 345 | (a doctors) | doctors | by the system | get patched up | -5807, 1287 |
| 346 | La Jolla Funding Group, LLC | money lender | **hand-made building** |  | -3651, -6570 |
| 347 | Corinthian Title Companuy | money lender | **hand-made building** |  | -3625, -6593 |
| 348 | (an estate agent) | estate agent | **hand-made building** |  | -3642, -6576 |
| 349 | Hair By Caylynn | hairdresser | **hand-made building** |  | -3867, -6381 |
| 350 | (a dentist) | dentist | by the system | get patched up | -3826, -7036 |
| 351 | Green Valley Church | place of worship | by the system | light a candle, sit a while | -3024, -2994 |
| 352 | E Med Spa | massage | by the system | rest | -3827, -7031 |
| 353 | (a doctors) | doctors | **hand-made building** |  | -3858, -6387 |
| 354 | UC San Diego Health Community Pharmacy | pharmacy | opens as something else | its building opens as clinic | -4775, -6900 |
| 355 | Wells Fargo | bank | by the system | bank your money | -3662, -6779 |
| 356 | Shell | fuel | **hand-made building** |  | -3963, -2258 |
| 357 | Golden Touch Nails & Spa | beauty | **hand-made building** |  | -5245, -4959 |
| 358 | (an engineer) | engineer | **hand-made building** |  | -3870, -6381 |
| 359 | (a healthcare) | healthcare | **hand-made building** |  | -3962, -6278 |
| 360 | (an alternative) | alternative | **hand-made building** |  | -3979, -6289 |
| 361 | (an insurance) | insurance | **hand-made building** |  | -3966, -6282 |
| 362 | (an estate agent) | estate agent | **hand-made building** |  | -3644, -6308 |
| 363 | Islands | restaurant | **hand-made building** |  | -3834, -2894 |
| 364 | Burma Place | restaurant | **hand-made building** |  | -3732, -6350 |
| 365 | ProfessioNail and Spa | beauty | **hand-made building** |  | -2524, -6406 |
| 366 | (an insurance) | insurance | **hand-made building** |  | -3828, -6423 |
| 367 | (a sculptor) | sculptor | **hand-made building** |  | -4340, -3024 |
| 368 | Timely Health | clinic | by the system | get patched up | -3092, -3073 |
| 369 | BH Hair Art | hairdresser | by the system | change your looks | -5809, 1309 |
| 370 | (a doctors) | doctors | **hand-made building** |  | -3863, -6387 |
| 371 | CoreBody Pilates Plus | fitness centre | **hand-made building** |  | -5250, -4954 |
| 372 | Arthur Murray Dance Center | dance | **hand-made building** |  | -3642, -6316 |
| 373 | Means Financial & Insurance Services, Inc. | money lender | **hand-made building** |  | -3637, -6571 |
| 374 | (a healthcare) | healthcare | **hand-made building** |  | -3972, -6288 |
| 375 | Ralphs | supermarket | **hand-made building** |  | -3797, -2326 |
| 376 | Rancho Bernardo Community Presbyterian Church | place of worship | not yet | no building there | -2447, -6729 |
| 377 | (a dentist) | dentist | **hand-made building** |  | -3866, -6387 |
| 378 | The UPS Store | post office | **hand-made building** |  | -3907, -2192 |
| 379 | (an engineer) | engineer | **hand-made building** |  | -3859, -6391 |
| 380 | Stretch U | fitness centre | **hand-made building** |  | -3633, -6327 |
| 381 | Panda Express | fast food | **hand-made building** |  | -3833, -3019 |
| 382 | PKI Sushi | restaurant | **hand-made building** |  | -3648, -6317 |
| 383 | Papa John's | fast food | **hand-made building** |  | -2519, -6399 |
| 384 | Center for the Protection of Inherent Rights | ngo | **hand-made building** |  | -3638, -6564 |
| 385 | Naturally Desi | fast food | **hand-made building** |  | -3638, -6328 |
| 386 | Tresses Salon | hairdresser | **hand-made building** |  | -3630, -6334 |
| 387 | Phenix | beauty | by the system | change your looks | -2211, -4800 |
| 388 | Panera Bread | fast food | **hand-made building** |  | -3880, -2801 |
| 389 | Hour Lashes | beauty | by the system | change your looks | -3834, -7025 |
| 390 | UC San Diego Health | clinic | by the system | get patched up | -4778, -6880 |
| 391 | Chevron | fuel | **hand-made building** |  | -3749, -6408 |
| 392 | Omni Lashes | beauty | **hand-made building** |  | -3903, -2195 |
| 393 | Incredible Café | restaurant | by the system | eat | -3836, -7015 |
| 394 | Tandoori Xpress | restaurant | **hand-made building** |  | -5259, -4945 |
| 395 | Pitstop Autoglass + Winshield Repair Service Center® | car repair | by the system | work an hour, have your car seen to, deliveries | -3862, -2402 |
| 396 | Jersey Mike's Subs | fast food | by the system | eat | -5290, -4971 |
| 397 | High Country Barbershop | hairdresser | by the system | change your looks | -5286, -4965 |
| 398 | Which Wich? | fast food | **hand-made building** |  | -4095, -2281 |
| 399 | (a dentist) | dentist | by the system | get patched up | -5281, -4960 |
| 400 | Iron Wok | fast food | **hand-made building** |  | -3626, -6347 |
| 401 | Dirty Dogs | pet grooming | **hand-made building** |  | -3899, -2199 |
| 402 | Spoon Thai | restaurant | by the system | eat | -2219, -4800 |
| 403 | Kelly’s Pub | pub | **hand-made building** |  | -5264, -4941 |
| 404 | Starbucks | cafe | **hand-made building** |  | -2516, -6390 |
| 405 | Dubu San Diego Tofu Company | restaurant | **hand-made building** |  | -3664, -6323 |
| 406 | Sapphire Indian Cuisine | restaurant | **hand-made building** |  | -3645, -6544 |
| 407 | (a company) | company | **hand-made building** |  | -4420, -6632 |
| 408 | California Bank & Trust | bank | **hand-made building** |  | -3819, -6489 |
| 409 | Miranda K Fitness | fitness centre | **hand-made building** |  | -3621, -6342 |
| 410 | EverSun | beauty | **hand-made building** |  | -3896, -2202 |
| 411 | McDonald's | fast food | by the system | eat | -5898, 2580 |
| 412 | Valentine's Nails Spa | beauty | by the system | a manicure | -2227, -4804 |
| 413 | Mattress Firm | bed | **hand-made building** |  | -4121, -2235 |
| 414 | Laasya School of Dance | dance | **hand-made building** |  | -3624, -6353 |
| 415 | UC San Diego Health Express Care | clinic | by the system | get patched up | -4797, -6894 |
| 416 | Sephora | cosmetics | **hand-made building** |  | -4094, -2292 |
| 417 | U.S. Bank | bank | **hand-made building** |  | -3808, -2291 |
| 418 | Ark Massage Spa | massage | **hand-made building** |  | -3622, -6362 |
| 419 | Chick-fil-A | fast food | **hand-made building** |  | -4252, -2190 |
| 420 | (an estate agent) | estate agent | **hand-made building** |  | -3619, -6351 |
| 421 | Barrel Riot | restaurant | **hand-made building** |  | -3648, -6353 |
| 422 | (a dentist) | dentist | by the system | get patched up | -2234, -4805 |
| 423 | Plaza Hair Salon | hairdresser | **hand-made building** |  | -3621, -6367 |
| 424 | RB Town Center | mall | not yet | no sort of room for it yet | -3563, -6698 |
| 425 | Round Table Pizza | restaurant | **hand-made building** |  | -3688, -6340 |
| 426 | Valvoline | car repair | **hand-made building** |  | -3828, -2744 |
| 427 | Carmel Mountain Ranch/Sabre Springs Recreation Center | sports hall | **hand-made building** |  | -5258, -776 |
| 428 | Bernardo Nails | beauty | **hand-made building** |  | -3619, -6371 |
| 429 | (a dentist) | dentist | **hand-made building** |  | -3616, -6360 |
| 430 | Chinese Family for Christ Church | place of worship | **hand-made building** |  | -4004, -5944 |
| 431 | Perlman Clinic++ | clinic | **hand-made building** |  | -3843, -2262 |
| 432 | U.S. Bank | bank | **hand-made building** |  | -3850, -2252 |
| 433 | J&E Cleaners | dry cleaning | **hand-made building** |  | -3618, -6376 |
| 434 | European Wax Center | beauty | **hand-made building** |  | -3835, -2276 |
| 435 | MyPoint Credit Union Rancho Bernardo | bank | **hand-made building** |  | -3664, -6350 |
| 436 | GameStop | video games | **hand-made building** |  | -3855, -2248 |
| 437 | Kumon | prep school | **hand-made building** |  | -3615, -6365 |
| 438 | Hallmark | gift | **hand-made building** |  | -3829, -2289 |
| 439 | The UPS Store | post office | **hand-made building** |  | -3617, -6381 |
| 440 | BB Acting Studio | training | **hand-made building** |  | -3613, -6370 |
| 441 | Merle Norman | cosmetics | **hand-made building** |  | -3644, -6365 |
| 442 | Lashes Desire | beauty | **hand-made building** |  | -3670, -6352 |
| 443 | Rancho Bernardo Senior Services | social facility | **hand-made building** |  | -3612, -6374 |
| 444 | Ellen Browning Scripps (EBS) Elementary School | school | not yet | no building there | -4404, 3316 |
| 445 | The Home Depot | doityourself | **hand-made building** |  | -3718, -2750 |
| 446 | RB Shoe Repair | shoe repair | **hand-made building** |  | -3677, -6351 |
| 447 | Morning Creek Elementary School | school | by the system | help out | -5653, 772 |
| 448 | (a dentist) | dentist | by the system | get patched up | -3916, -6680 |
| 449 | The Golf Bar | bar | **hand-made building** |  | -3618, -6388 |
| 450 | Compa Coffee Roasters | coffee | by the system | eat | -3851, -7015 |
| 451 | Silvergate Medical | clinic | **hand-made building** |  | -3611, -6379 |
| 452 | Bank of America | bank | **hand-made building** |  | -3935, -2301 |
| 453 | San Diego County Credit Union | bank | **hand-made building** |  | -3551, -6616 |
| 454 | Costco Gasoline | fuel | **hand-made building** |  | -3945, -2886 |
| 455 | IHOP | restaurant | **hand-made building** |  | -3703, -6411 |
| 456 | Belmont Village Senior Living Sabre Springs | social facility | opens as something else | its building opens as flat | -5865, 501 |
| 457 | Dingeman Elementary School | school | by the system | help out | -5276, 2855 |
| 458 | Code Ninjas | training | **hand-made building** |  | -3593, -6404 |
| 459 | Short Music Store | music | **hand-made building** |  | -3268, -3005 |
| 460 | Bushfire Kitchen | restaurant | **hand-made building** |  | -3562, -6599 |
| 461 | El Misa Cafe | cafe | **hand-made building** |  | -3614, -6408 |
| 462 | Roberto's Taco Shop RB | fast food | **hand-made building** |  | -3613, -6415 |
| 463 | Chinese Bible Church of San Diego - Main Campus - Building 2 | place of worship | by the system | light a candle, sit a while | -3192, -2959 |
| 464 | (a kindergarten) | kindergarten | by the system | help out | -3870, 1468 |
| 465 | The Church at Rancho Bernardo | place of worship | **hand-made building** |  | -4006, -6639 |
| 466 | San Diego Gymnastics & Parkour | fitness centre | **hand-made building** |  | -3542, -6626 |
| 467 | Costco Tire Center | tyres | **hand-made building** |  | -3829, -2968 |
| 468 | Vons | supermarket | by the system | buy food | -3474, -6739 |
| 469 | CVS Pharmacy | chemist | **hand-made building** |  | -3600, -6442 |
| 470 | North City Presbyterian Church | church | by the system | light a candle, sit a while | -3875, 1421 |
| 471 | Kaiser Permanente Rancho Bernardo Medical Offices | clinic | opens as something else | its building opens as office | -3846, -7231 |
| 472 | Manna's Martial Arts | school | **hand-made building** |  | -3489, -3052 |
| 473 | Chinese Bible Church of San Diego - Main Campus - Building 1 | place of worship | **hand-made building** |  | -3305, -2985 |
| 474 | The Shop Pizza + Cocktails | restaurant | **hand-made building** |  | -3516, -6625 |
| 475 | (an office) | office | **hand-made building** |  | -4392, -3963 |
| 476 | The Gym | fitness centre | **hand-made building** |  | -3500, -6667 |
| 477 | Casa Lahori | restaurant | **hand-made building** |  | -3512, -6628 |
| 478 | Aura Tobacco | e-cigarette | by the system | buy a drink | -3586, -6770 |
| 479 | SiDNY's Bagels & Deli | deli | **hand-made building** |  | -3508, -6633 |
| 480 | BHC Chicken | restaurant | **hand-made building** |  | -3504, -6637 |
| 481 | Summer’s Deli | deli | **hand-made building** |  | -5581, -6615 |
| 482 | Town Center Cleaners | dry cleaning | by the system | change your jacket | -3584, -6774 |
| 483 | Rancho Bernardo Middle School | school | by the system | help out | -2442, -4212 |
| 484 | Verizon | mobile phone | **hand-made building** |  | -3963, -2433 |
| 485 | The Westwood Club | sports centre | by the system | work out | -4567, -7551 |
| 486 | Companion Care Veterinary Hospital | veterinary | **hand-made building** |  | -3565, -6499 |
| 487 | Starbucks | cafe | opens as something else | its building opens as market | -3493, -6742 |
| 488 | (a company) | company | **hand-made building** |  | -5258, -5190 |
| 489 | Beauty By Dolly | hairdresser | **hand-made building** |  | -4119, -2333 |
| 490 | In-N-Out Burger | fast food | **hand-made building** |  | -3976, -2399 |
| 491 | (an estate agent) | estate agent | **hand-made building** |  | -3574, -6542 |
| 492 | Deerwood Leasing Office | commercial | not yet | no sort of room for it yet | -5684, -5155 |
| 493 | Rolling Hills Elementary School | school | **hand-made building** |  | -5335, -3317 |
| 494 | China Fun | restaurant | by the system | eat | -3581, -6787 |
| 495 | El Pollo Loco | fast food | **hand-made building** |  | -3903, -2357 |
| 496 | Westwood Elementary School | school | by the system | help out | -4824, -7755 |
| 497 | Jamba | fast food | **hand-made building** |  | -4117, -2339 |
| 498 | Shoal Creek Elementary School | school | **hand-made building** |  | -4397, -842 |
| 499 | claire's | fashion accessories | **hand-made building** |  | -4115, -2342 |
| 500 | GOLFTEC | training | **hand-made building** |  | -3553, -6572 |
| 501 | Turtleback Elementary School | school | **hand-made building** |  | -4853, -4905 |
| 502 | Pho Ca Dao & Grill | restaurant | by the system | eat | -3881, -6981 |
| 503 | Courtyard San Diego Rancho Bernardo | hotel | **hand-made building** |  | -4000, -6438 |
| 504 | Tutti Frutti | ice cream | **hand-made building** |  | -4113, -2348 |
| 505 | Sony | commercial | not yet | no sort of room for it yet | -5189, -6111 |
| 506 | Unicorn Jewelry & Watch Boutique | jewelry | **hand-made building** |  | -3579, -6519 |
| 507 | Highland Ranch Elementary School | school | **hand-made building** |  | -3427, -2626 |
| 508 | (a company) | company | by the system | work, deliveries | -3842, -7210 |
| 509 | Taco Bell | fast food | **hand-made building** |  | -4200, -2202 |
| 510 | Soloma Medical Center | clinic | **hand-made building** |  | -3551, -6558 |
| 511 | Flowers a la Carte | florist | by the system | new clothes | -4226, -2207 |
| 512 | (a dentist) | dentist | **hand-made building** |  | -4129, -2337 |
| 513 | Sport Clips | hairdresser | by the system | change your looks | -3575, -6795 |
| 514 | Curry and More | restaurant | by the system | eat | -3881, -6997 |
| 515 | Swadeshi Indian Grocery Store | supermarket | **hand-made building** |  | -3548, -6546 |
| 516 | Pizza Hut | restaurant | by the system | eat | -3881, -7003 |
| 517 | T.O Nailology | beauty | by the system | a manicure | -3568, -6795 |
| 518 | Mount Woodson Fire Station #86 | fire station | by the system | pay fines, deliveries | 7297, -5346 |
| 519 | The Coffee Bean & Tea Leaf | cafe | **hand-made building** |  | -3966, -2663 |
| 520 | (a tailor) | tailor | by the system | change your jacket | -3563, -6796 |
| 521 | Bernardo Heights Middle School | school | **hand-made building** |  | -2789, -4131 |
| 522 | Barnes & Noble | books | **hand-made building** |  | -4107, -2369 |
| 523 | The Kebab Shop | fast food | by the system | eat | -3524, -6789 |
| 524 | PostalAnnex | post office | by the system | pay fines, deliveries | -3558, -6796 |
| 525 | (an optician) | optician | by the system | work, deliveries | -3529, -6794 |
| 526 | (a dentist) | dentist | by the system | get patched up | -3540, -6800 |
| 527 | Strands Salon | hairdresser | by the system | change your looks | -3553, -6799 |
| 528 | Division of the State Architect | government | **hand-made building** |  | -5561, -5969 |
| 529 | Creekside Elementary School | school | by the system | help out | -3916, 1773 |
| 530 | Seven Spears | dojo | by the system | take a class | -3547, -6800 |
| 531 | At Home | department store | **hand-made building** |  | -3987, -2748 |
| 532 | Rancho Bernardo Inn | hotel | by the system | sleep | -2952, -7875 |
| 533 | (a tax advisor) | tax advisor | **hand-made building** |  | -3970, -2665 |
| 534 | Veranda Restaurant & Bar | restaurant | opens as something else | its building opens as lobby | -2961, -7883 |
| 535 | UBS | bank | by the system | bank your money | -3963, -7072 |
| 536 | AVANT Restaurant | restaurant | opens as something else | its building opens as lobby | -2977, -7887 |
| 537 | F.Y. eyes | shop | **hand-made building** |  | -3975, -2666 |
| 538 | Marshalls | department store | **hand-made building** |  | -4167, -2354 |
| 539 | Dick's Sporting Goods | sports | **hand-made building** |  | -4279, -2334 |
| 540 | Rancho Bernardo Self Storage | storage rental | **hand-made building** |  | -5696, -5777 |
| 541 | Gymnasium | sports hall | **hand-made building** |  | -2813, -4103 |
| 542 | (an alternative) | alternative | **hand-made building** |  | -3982, -2668 |
| 543 | Ross | department store | **hand-made building** |  | -4112, -2407 |
| 544 | Palomar College Rancho Bernardo Education Center | university | by the system | help out | -5063, -6977 |
| 545 | (an office) | office | by the system | work, deliveries | -5359, -6900 |
| 546 | The Spa at Rancho Bernardo Inn | massage | opens as something else | its building opens as lobby | -3101, -8003 |
| 547 | Hilton Garden Inn | hotel | by the system | sleep | -3910, -7273 |
| 548 | (a company) | company | by the system | work, deliveries | -5792, -6076 |
| 549 | 24 Hour Fitness | fitness centre | by the system | work out | -3900, -7142 |
| 550 | (a company) | company | **hand-made building** |  | -5605, 2123 |
| 551 | SecureSpace Self Storage Rancho Penasquitos | storage rental | not yet | no building there | -5971, -270 |
| 552 | Nordstrom Rack | clothes | **hand-made building** |  | -4066, -2488 |
| 553 | Nothing Bundt Cakes | pastry | **hand-made building** |  | -4239, -2324 |
| 554 | Total Wine | alcohol | **hand-made building** |  | -4053, -2533 |
| 555 | Banana Republic Factory Outlet | clothes | **hand-made building** |  | -4101, -2449 |
| 556 | Sprouts Farmers Market | supermarket | **hand-made building** |  | -4216, -2348 |
| 557 | Michaels | craft | **hand-made building** |  | -4021, -2667 |
| 558 | T-Mobile | mobile phone | **hand-made building** |  | -4031, -2631 |
| 559 | OshKosh B'gosh | clothes | **hand-made building** |  | -4022, -2644 |
| 560 | AT&T | mobile phone | **hand-made building** |  | -4039, -2604 |
| 561 | GNC | nutrition supplements | **hand-made building** |  | -4041, -2597 |
| 562 | (a healthcare) | healthcare | **hand-made building** |  | -4041, -2589 |
| 563 | Sally Beauty | hairdresser supply | **hand-made building** |  | -4044, -2578 |
| 564 | Central Plant Club | fitness centre | **hand-made building** |  | -4924, -6411 |
| 565 | Cafeteria | food court | **hand-made building** |  | -2852, -3862 |
| 566 | Performing Arts Center | theatre | **hand-made building** |  | -2800, -4034 |
| 567 | Rancho Bernardo High School | school | by the system | help out | -2828, -3738 |
