# Every named place in and round Poway, and how far it is

Made by `node tools/world/places.mjs --write` (its header says from what); don't edit it by hand. Finished one by hand? Add a line to `tools/world/placesdone.mjs` and run it again.
The names are the map's (OpenStreetMap, © its contributors, ODbL); the game's own signs carry made-up ones. Practices and workshops, which often carry somebody's own name, are listed as what they are; what stands in a house has no name and no spot here.

- **by hand**: its rooms are laid out after that very building.
- **by the system**: a door that opens, and rooms fitted out for what it is, with something to do there (`src/world/anydoor.js`, `roomplaces.js`, `errands.js`). Not that place's own rooms.
- **opens as something else**: you can walk in, but behind the door is another sort of place.
- **not yet**: no way in.

| | Places | By hand | By the system | As something else | Not yet |
|---|---|---|---|---|---|
| Inside the city of Poway | 423 | 2 | 344 | 66 | 11 |
| Round it | 567 | 0 | 434 | 107 | 26 |

198 more are outdoors (parks, courses, parking, memorials) and not listed.

## All buildings, named or not

| | Buildings | With a door that opens |
|---|---|---|
| houses | 30,508 | the towns' own work (`src/world/homes`) |
| every other building | 1,814 | 1,803 |
| detached garages | 1,339 | 1,319 |
| apartment buildings | 956 | 955 |
| sheds | 719 | 673 |
| terraces | 391 | the towns' own work (`src/world/homes`) |
| canopies | 227 | open anyway |
| parking decks | 7 | open anyway |

## Inside the city, the most seen first

How much a place is seen: the streets within 180 m of it, the big ones counting most.

| | Place | What it is | State | In the game | x, z |
|---|---|---|---|---|---|
| 1 | Living Way Church | place of worship | by the system | light a candle, sit a while | -108, -1978 |
| 2 | (a dentist) | dentist | by the system | get patched up | -135, 367 |
| 3 | Midland Animal Clinic | veterinary | by the system | get patched up | -83, -1202 |
| 4 | Swagyu Burger | fast food | by the system | eat | 1038, -1982 |
| 5 | California Coast Credit Union | bank | by the system | bank your money | -114, 368 |
| 6 | Park Chuch | place of worship | by the system | light a candle, sit a while | -142, -338 |
| 7 | Mobil | fuel | by the system | buy food | -194, 365 |
| 8 | The Picadilly Wine and Spirits | alcohol | by the system | buy a drink | 1076, -1943 |
| 9 | Fresh Donuts & Coffee | cafe | by the system | eat | 1037, -1968 |
| 10 | Domino's | fast food | by the system | eat | -92, 367 |
| 11 | Rigoberto's | fast food | by the system | eat | 1037, -1962 |
| 12 | (an office) | office | by the system | work, deliveries | -81, -2077 |
| 13 | Mobil Mart | convenience | by the system | buy food | -196, 348 |
| 14 | Panda Express | fast food | by the system | eat | -82, 368 |
| 15 | Juice & Smoothie | fast food | by the system | eat | 1038, -1956 |
| 16 | 300 Building | school | by the system | help out | -90, -2103 |
| 17 | Poway Adult School Office | educational institution | by the system | work, deliveries | -73, -2073 |
| 18 | Santorini Island Grill | fast food | by the system | eat | 1051, -1944 |
| 19 | 76 | fuel | by the system | buy food | 1010, -1981 |
| 20 | Star Station Smog Check | vehicle inspection | opens as something else | its building opens as retail | -205, 348 |
| 21 | Stater Bros. | supermarket | by the system | buy food | -224, 458 |
| 22 | Swagyu Chop Shop | butcher | by the system | buy food | 1044, -1945 |
| 23 | Club Pilates | fitness centre | by the system | work out | -120, 314 |
| 24 | European Automotive Center | car repair | by the system | work an hour, have your car seen to, deliveries | -153, -1309 |
| 25 | Perfect Beauty Bar | beauty | by the system | change your looks | -120, 302 |
| 26 | The Church of Jesus Christ of Latter-day Saints | place of worship | by the system | light a candle, sit a while | 1155, -1931 |
| 27 | Circle K | convenience | by the system | buy food | 1015, -1959 |
| 28 | 400 Building | school | by the system | help out | -72, -2105 |
| 29 | Mathnasium | prep school | opens as something else | its building opens as salon, clinic, sandwich | -121, 291 |
| 30 | In-N-Out Burger | fast food | by the system | eat | -1073, 2329 |
| 31 | Poway Adult School | school | by the system | help out | -59, -2095 |
| 32 | Sunshine Animal Hospital | veterinary | by the system | get patched up | -120, 281 |
| 33 | O'Brien's Boulangerie | cafe | by the system | eat | -111, 2109 |
| 34 | Toyota of Poway | car | by the system | new clothes | -80, 478 |
| 35 | Mattress Firm | bed | by the system | new clothes | 8, 372 |
| 36 | San Diego Cultural Library | library | not yet | no building there | -1524, -6497 |
| 37 | The Life Church of North County | place of worship | opens as something else | its building opens as cleaners | 741, 412 |
| 38 | So Cal Famous Beach Ice | ice cream | by the system | eat | -299, 376 |
| 39 | The Well | place of worship | by the system | light a candle, sit a while | -168, -135 |
| 40 | Taco Bell | fast food | by the system | eat | -1080, 334 |
| 41 | The Hop Stop | restaurant | opens as something else | its building opens as liquor | -88, -1008 |
| 42 | 200 Building | school | by the system | help out | -40, -2075 |
| 43 | Templars Hall | hall | by the system | coffee | -172, -1128 |
| 44 | Cornerstone Church of Poway | place of worship | by the system | light a candle, sit a while | -66, -133 |
| 45 | Baba Kabob Poway | restaurant | by the system | eat | -299, 370 |
| 46 | Oscar's Mexican Food | fast food | by the system | eat | -1943, 575 |
| 47 | Luckie Coffee | cafe | by the system | eat | -91, -910 |
| 48 | Sam's Barber | hairdresser | by the system | change your looks | -91, -921 |
| 49 | Crystal Gardens Florist | florist | by the system | new clothes | 7, 355 |
| 50 | Wholly Crepe | restaurant | by the system | eat | -90, -928 |
| 51 | Smokin J's BBQ | restaurant | by the system | eat | -91, -902 |
| 52 | Cluckin' Bell | restaurant | by the system | eat | -91, -898 |
| 53 | Coffee Wave | cafe | by the system | eat | -299, 365 |
| 54 | Poway Center for the Performing Arts | arts centre | **by hand** | lobby, house, stage, scene shop | 965, -4102 |
| 55 | Iron Pan Thai Kitchen | restaurant | by the system | eat | -299, 359 |
| 56 | Mission Cellars Local Handcrafted Wine | wine | by the system | buy a drink | -80, -984 |
| 57 | Old Poway Market | supermarket | by the system | buy food | -80, -955 |
| 58 | NAPA Auto Parts | car parts | by the system | new clothes | -1412, 2304 |
| 59 | The Barn Redefined | shop | by the system | new clothes | -79, -971 |
| 60 | (car repair, in a house) | car repair | not yet | drawn as a house |  |
| 61 | Hertz | car rental | by the system | work, deliveries | -1371, 413 |
| 62 | Orangetheory Fitness | fitness centre | by the system | work out | -2976, 1016 |
| 63 | Sluggfishing | fishing | opens as something else | its building opens as wings | -1031, 350 |
| 64 | 500 Building | school | by the system | help out | -39, -2102 |
| 65 | Poway Gold Family Health Center | clinic | by the system | get patched up | -1328, 337 |
| 66 | Midas | car repair | opens as something else | its building opens as pets, cafe, mexican | -2011, 556 |
| 67 | Bank of America | bank | by the system | bank your money | -1964, 509 |
| 68 | (a kindergarten) | kindergarten | by the system | help out | -35, -79 |
| 69 | Best Western | hotel | opens as something else | its building opens as salon | 373, 446 |
| 70 | Poway Road Mini Storage | storage rental | by the system | work an hour, have your car seen to, deliveries | 976, 435 |
| 71 | Raising Cane's | fast food | by the system | eat | -1974, 616 |
| 72 | Saint John of Damascus Orthodox Church | place of worship | by the system | light a candle, sit a while | -1604, -6547 |
| 73 | Roo Automotive | car repair | by the system | work an hour, have your car seen to, deliveries | 731, 455 |
| 74 | Filippi's Pizza Grotto Poway | restaurant | by the system | eat | -3089, 1003 |
| 75 | Hawaiian Fresh Seafood | restaurant | by the system | eat | -3048, 964 |
| 76 | Franco's Flapjack Family Restaurant | restaurant | by the system | eat | 754, 373 |
| 77 | Sprouts Farmers Market | supermarket | by the system | buy food | -243, 295 |
| 78 | Vertical Hold | sports centre | by the system | work out | -786, 1867 |
| 79 | (a plumber) | plumber | by the system | work an hour, have your car seen to, deliveries | 1130, 397 |
| 80 | Calvary Chapel of Poway Valley | place of worship | not yet | no building there | -759, 381 |
| 81 | Sharkey's Cuts for Kids | hairdresser | by the system | change your looks | -3042, 960 |
| 82 | Hamburger Factory | restaurant | by the system | eat | -175, -1068 |
| 83 | Lutheran Church of the Incarnation | place of worship | not yet | drawn as a house | -1412, -6524 |
| 84 | 7-Eleven | fuel | by the system | buy food | 1067, 389 |
| 85 | Pedder Hyundai of Poway | car | by the system | new clothes | 382, 361 |
| 86 | Chipotle | fast food | by the system | eat | -328, 367 |
| 87 | Fire Station 2 | fire station | by the system | pay fines, deliveries | 374, -6562 |
| 88 | The Salvation Army | charity | by the system | new clothes | -1298, 335 |
| 89 | El Ranchito Taco Shop | fast food | by the system | eat | 7, 329 |
| 90 | Starbucks | cafe | by the system | eat | -3035, 957 |
| 91 | McDonald's | fast food | by the system | eat | -2308, 805 |
| 92 | (a dentist) | dentist | by the system | get patched up | -2163, -4227 |
| 93 | Donuts N Things | fast food | by the system | eat | -274, 311 |
| 94 | Artistry In Gold | jewelry | by the system | new clothes | -956, 359 |
| 95 | WillScot | storage rental | by the system | work an hour, have your car seen to, deliveries | 621, 2844 |
| 96 | Gelato Sweet Spot | ice cream | by the system | eat | -1027, 329 |
| 97 | 600 Building | school | by the system | help out | -35, -2122 |
| 98 | (an office) | office | by the system | work, deliveries | -183, 2645 |
| 99 | Big O Tires | tyres | by the system | work an hour, have your car seen to, deliveries | -1424, 424 |
| 100 | Cappuccino Cottage | cafe | not yet | no building there | -763, 363 |
| 101 | Mexican Bar | restaurant | by the system | eat | -2931, 1037 |
| 102 | Salsa Mexican Food | fast food | by the system | eat | -855, 358 |
| 103 | Pho Ca Dao | restaurant | by the system | eat | -1904, 569 |
| 104 | United Oil | fuel | by the system | buy food | -2402, 862 |
| 105 | Carl's Jr. | fast food | by the system | eat | 439, 2368 |
| 106 | Transformation Salon & Spa | hairdresser | by the system | change your looks | -281, 309 |
| 107 | ampm | convenience | by the system | buy food | -1724, 435 |
| 108 | Walter Anderson | retail | opens as something else | its building opens as classroom | -1094, 2192 |
| 109 | (a childcare) | childcare | by the system | help out | -1094, 2193 |
| 110 | PP Cut & Shave | hairdresser | by the system | change your looks | -1026, 321 |
| 111 | O'Reilly Auto Parts | car parts | by the system | new clothes | -717, 365 |
| 112 | Mesa View Baptist Church | place of worship | by the system | light a candle, sit a while | -2613, 506 |
| 113 | Poway Fire Station 1 | fire station | by the system | pay fines, deliveries | -586, 629 |
| 114 | Poway Community Library | library | by the system | pay fines, deliveries | -1032, 443 |
| 115 | Poway Powersports | motorcycle | by the system | new clothes | 997, 336 |
| 116 | Ogden Cleaners | dry cleaning | by the system | change your jacket | -251, 529 |
| 117 | AO Nails & Lashes | beauty | by the system | a manicure | 8, 312 |
| 118 | Poway Animal Hospital | veterinary | opens as something else | its building opens as mexican | -2915, 1041 |
| 119 | Rocket | convenience | by the system | buy food | -2404, 846 |
| 120 | Tutoring Club | prep school | opens as something else | its building opens as asian, barber, salon | -1026, 314 |
| 121 | Jersey Mike's Subs | fast food | by the system | eat | -2491, -2543 |
| 122 | KRC Rock | building materials | by the system | new clothes | -2947, 1078 |
| 123 | (an office) | office | by the system | work, deliveries | -170, 2511 |
| 124 | Taco Taco | restaurant | by the system | eat | -485, 61 |
| 125 | Costco car wash | car wash | by the system | work an hour, have your car seen to, deliveries | 252, 2751 |
| 126 | (plumber, in a house) | plumber | not yet | drawn as a house |  |
| 127 | Poway Heritage Museum | museum | opens as something else | its building opens as burger | -197, -1060 |
| 128 | Community Church of Poway | place of worship | by the system | light a candle, sit a while | -491, -32 |
| 129 | Five Guys | fast food | by the system | eat | -719, 428 |
| 130 | Ted's World of Arcade | amusement arcade | opens as something else | its building opens as asian, sandwich, salon | -3055, 936 |
| 131 | Poway Water | water | by the system | buy food | -293, 308 |
| 132 | Poway Bicycle | bicycle | by the system | new clothes | -2384, -2391 |
| 133 | Citibank | bank | by the system | bank your money | -428, 425 |
| 134 | Pedder Chrysler Dodge Ram + Jeep of Poway | car | by the system | new clothes | 281, 475 |
| 135 | Cricket Wireless | mobile phone | by the system | a new number | -484, 55 |
| 136 | Poway Cleaners | dry cleaning | by the system | change your jacket | -2494, -2535 |
| 137 | Floaties Swim School | sports centre | by the system | work out | -963, 333 |
| 138 | Sunshine Salong & Spa | beauty | by the system | change your looks | -1023, 309 |
| 139 | Advanced Care Veterinary Hospital | veterinary | by the system | get patched up | -2430, 928 |
| 140 | (a dentist) | dentist | by the system | get patched up | -496, 21 |
| 141 | Benni's Salon | hairdresser | by the system | change your looks | -3050, 932 |
| 142 | Jiffy Lube | car repair | by the system | work an hour, have your car seen to, deliveries | -494, 634 |
| 143 | Silverado Liquor & Cigar | alcohol | by the system | buy a drink | -2496, -2529 |
| 144 | Manzanita Roasting Co | cafe | by the system | eat | -1125, -8039 |
| 145 | Poway's Irish Pub | pub | by the system | eat | -666, 359 |
| 146 | Idego Coffee Roasters | cafe | by the system | eat | -719, 434 |
| 147 | The Boba Co. | cafe | by the system | eat | -297, 308 |
| 148 | Rose's Nails | beauty | by the system | a manicure | -2416, -2432 |
| 149 | Crossfit Unsung | fitness centre | by the system | work out | -716, 345 |
| 150 | Sushi Roka Bar & Grill | restaurant | by the system | eat | -502, 531 |
| 151 | (a dentist) | dentist | by the system | get patched up | -2547, 1069 |
| 152 | Mission Federal Credit Union | bank | by the system | bank your money | -375, 429 |
| 153 | Kahoots | pet | by the system | hold a puppy | -495, 245 |
| 154 | The Parlor Barber Shop | hairdresser | by the system | change your looks | -2498, -2523 |
| 155 | Chick-fil-A | fast food | by the system | eat | -383, 365 |
| 156 | PW Mart | alcohol | by the system | buy a drink | -2612, 1078 |
| 157 | Thai Ladle | restaurant | by the system | eat | -3043, 929 |
| 158 | Ross | department store | by the system | new clothes | -87, 223 |
| 159 | Monique's Skin & Hair Salon | hairdresser | opens as something else | its building opens as retail | -2388, -2387 |
| 160 | Jersey Mike's Subs | fast food | by the system | eat | -719, 438 |
| 161 | Mainstream Bar & Grill | restaurant | by the system | eat | -571, 528 |
| 162 | Friends of the Poway Library Bookstore | books | opens as something else | its building opens as counter | -1001, 458 |
| 163 | Pit Stop Sports Bar | bar | by the system | eat | -1687, 428 |
| 164 | AutoZone | car parts | by the system | new clothes | -573, 487 |
| 165 | Ace Tutoring | prep school | opens as something else | its building opens as pizza, asian, nails | -2423, -2438 |
| 166 | Poway Smoke Shop | tobacco | by the system | buy a drink | -302, 308 |
| 167 | Poway DMV | government | opens as something else | its building opens as clinic | -469, 17 |
| 168 | Brigantine | restaurant | by the system | eat | -490, 444 |
| 169 | Marines | government | opens as something else | its building opens as asian, sandwich, salon | -3037, 926 |
| 170 | Hampton Inn & Suites | hotel | by the system | sleep | 644, 2339 |
| 171 | ABC Apprenticeship Training | school | by the system | help out | 310, 2866 |
| 172 | Poway Social House | restaurant | by the system | eat | -484, 38 |
| 173 | Ford repair | car repair | by the system | work an hour, have your car seen to, deliveries | -1914, 389 |
| 174 | KFC | fast food | by the system | eat | -2055, 589 |
| 175 | Chopsticks Chinese Cuisine | restaurant | by the system | eat | -2429, -2447 |
| 176 | Sherwin-Williams | paint | by the system | new clothes | -108, 199 |
| 177 | Signature Dance Academy | dance | by the system | take a class | -1015, 301 |
| 178 | The Olde Carriage Tavern | bar | by the system | eat | -1688, 441 |
| 179 | (a dentist) | dentist | by the system | get patched up | -3030, 925 |
| 180 | Twin Peaks Cleaners | dry cleaning | by the system | change your jacket | -2434, -2451 |
| 181 | Eversun | beauty | by the system | change your looks | -2983, 937 |
| 182 | Ichizen Sushi and Japanese Cuisine | restaurant | by the system | eat | -719, 447 |
| 183 | (an audiologist) | audiologist | opens as something else | its building opens as retail | -2393, -2384 |
| 184 | Lynch Dance Institute | dancing school | by the system | take a class | -2890, 1030 |
| 185 | La Michoacana | ice cream | by the system | eat | -306, 308 |
| 186 | Costco Gasoline | fuel | by the system | buy food | -107, 2642 |
| 187 | Wells Fargo | bank | by the system | bank your money | -496, 363 |
| 188 | Unique Ultrasound: Poway | clinic | by the system | get patched up | -2549, 2863 |
| 189 | (a kindergarten) | kindergarten | by the system | help out | -972, 312 |
| 190 | Ai Sushi And Teriyaki | restaurant | by the system | eat | -2554, 2861 |
| 191 | Verizon GoWireless Poway | mobile phone | by the system | a new number | -428, 440 |
| 192 | Lumpia House | restaurant | by the system | eat | -995, 300 |
| 193 | Pacific Pizza | restaurant | by the system | eat | -2439, -2456 |
| 194 | (a dentist) | dentist | by the system | get patched up | -2155, -4154 |
| 195 | Sunshine Spa | massage | by the system | rest | -309, 310 |
| 196 | A Pawsitive Dog Spa | pet grooming | opens as something else | its building opens as spa, asian, clinic | -2894, 1005 |
| 197 | (an alternative) | alternative | by the system | get patched up | -2896, 999 |
| 198 | Pin Lu | massage | by the system | rest | -2898, 994 |
| 199 | U.S. Bank | bank | by the system | bank your money | -568, 424 |
| 200 | FedEx Office | copyshop | by the system | work, deliveries | -492, 560 |
| 201 | Little Caesars | fast food | by the system | eat | -720, 453 |
| 202 | Wingstop | fast food | by the system | eat | -613, 354 |
| 203 | Poway Honda | car | by the system | new clothes | 192, 485 |
| 204 | Anytime Fitness | fitness centre | by the system | work out | -3022, 921 |
| 205 | Kaminski's Bar & Grill | restaurant | by the system | eat | -1874, 533 |
| 206 | The Original Pancake House | restaurant | by the system | eat | -2448, -2464 |
| 207 | Starbucks | cafe | by the system | eat | -2454, 2829 |
| 208 | Ryukyu Japan Karate Do | dojo | by the system | take a class | -2896, 987 |
| 209 | Roy's Cut Barber Shop | hairdresser | by the system | change your looks | -313, 310 |
| 210 | Harney | restaurant | by the system | eat | -2900, 975 |
| 211 | Poway Post Office | post office | by the system | pay fines, deliveries | -217, 226 |
| 212 | Kingdom Hall | place of worship | by the system | light a candle, sit a while | 1138, 476 |
| 213 | Boot Barn | clothes | opens as something else | its building opens as market | -59, 234 |
| 214 | Shell | fuel | by the system | buy food | -608, 423 |
| 215 | Poway Sheriff Station | police | by the system | pay fines, deliveries | -1059, 534 |
| 216 | All star glass | car repair | opens as something else | its building opens as mexican, office | -2191, 719 |
| 217 | AT&T | mobile phone | by the system | a new number | -2971, 932 |
| 218 | Trinity Baptist Church | place of worship | by the system | light a candle, sit a while | 1355, 454 |
| 219 | Paradise Sewing & Vacuum | fabric | opens as something else | its building opens as wings, nails, asian | -791, 295 |
| 220 | T-Mobile | mobile phone | by the system | a new number | -599, 540 |
| 221 | SO CAL Dance | dancing school | by the system | take a class | -3012, 916 |
| 222 | The UPS Store | post office | opens as something else | its building opens as burger, pizza, sandwich | -720, 465 |
| 223 | Discovery Isle Preschool | school | by the system | help out | -2291, -2204 |
| 224 | Petco | veterinary | by the system | get patched up | -616, 539 |
| 225 | Starbucks | cafe | by the system | eat | -474, 251 |
| 226 | Walmart Supercenter | supermarket | by the system | buy food | -247, 98 |
| 227 | Star Nails & Spa | beauty | by the system | a manicure | -778, 295 |
| 228 | Michaels | craft | by the system | new clothes | -703, 541 |
| 229 | Ford | car | by the system | new clothes | -1887, 421 |
| 230 | Poway Martial Arts | dojo | by the system | take a class | -765, 296 |
| 231 | Clarity Nails & Spa | beauty | by the system | a manicure | -720, 473 |
| 232 | Bongiorno's New York Pizza | restaurant | by the system | eat | -658, 328 |
| 233 | Ramada | hotel | not yet | drawn as a house | -2442, 813 |
| 234 | Cully's Restaurant | restaurant | by the system | eat | -741, 298 |
| 235 | Poway Performing Arts Theatre | theatre | opens as something else | its building opens as wings, nails, asian | -754, 296 |
| 236 | Mobil | fuel | by the system | buy food | -2514, -2428 |
| 237 | A New Twist | hairdresser | by the system | change your looks | -735, 298 |
| 238 | (ice cream, in a house) | ice cream | not yet | drawn as a house |  |
| 239 | Pomerado Christian Church | place of worship | by the system | light a candle, sit a while | -1973, -4938 |
| 240 | Circle K | convenience | by the system | buy food | -2516, -2411 |
| 241 | Walmart Garden Center | garden centre | opens as something else | its building opens as market | -293, 29 |
| 242 | Charlie's Barber | hairdresser | by the system | change your looks | -728, 299 |
| 243 | Addy's Bistro | restaurant | by the system | eat | 177, 2301 |
| 244 | Convenient Food Mart | convenience | by the system | buy food | -604, 438 |
| 245 | Carl's Jr. | fast food | by the system | eat | -2510, -2464 |
| 246 | Express Car Wash | car wash | opens as something else | its building opens as market | -619, 446 |
| 247 | City Office Building | public building | opens as something else | its building opens as market | -707, 659 |
| 248 | (an estate agent) | estate agent | by the system | work, deliveries | -462, 251 |
| 249 | Nova Luna | fitness centre | by the system | work out | -2997, 907 |
| 250 | Domino's | fast food | by the system | eat | -2455, 2869 |
| 251 | El Pollo Loco | fast food | by the system | eat | -2482, 945 |
| 252 | Five Below | variety store | opens as something else | its building opens as market | -41, 234 |
| 253 | (a dentist) | dentist | by the system | get patched up | -2336, 2934 |
| 254 | Discount Tire | tyres | by the system | work an hour, have your car seen to, deliveries | -2029, 680 |
| 255 | (an optometrist) | optometrist | by the system | get patched up | -634, 522 |
| 256 | Walgreens | chemist | by the system | buy bandages | -582, 333 |
| 257 | Ewing Outdoor Supply | building materials | opens as something else | its building opens as wings | -2833, 1068 |
| 258 | Kohl's | department store | by the system | new clothes | -1285, 2387 |
| 259 | Phenix Salon Suites Poway | hairdresser | by the system | change your looks | -652, 521 |
| 260 | Massage Lux | massage | by the system | rest | -2989, 902 |
| 261 | City Council Chambers | townhall | by the system | pay fines, deliveries | -666, 688 |
| 262 | Home depot Garden center | garden centre | by the system | new clothes | -81, 2499 |
| 263 | Don's Liquor | alcohol | by the system | buy a drink | -721, 491 |
| 264 | Jack in the Box | fast food | by the system | eat | -2503, 875 |
| 265 | cupCAKES a la Yola | bakery | by the system | eat | -721, 498 |
| 266 | Ortho Mattress | bed | by the system | new clothes | -2525, -2357 |
| 267 | Jersey Mike's Subs | fast food | by the system | eat | -2357, 2940 |
| 268 | Dollar Tree | variety store | opens as something else | its building opens as market | -2631, 1023 |
| 269 | Kumeyaay Ipai Interpretive Center | museum | by the system | coffee | -1862, 658 |
| 270 | Heaven Salon | hairdresser | by the system | change your looks | -2978, 896 |
| 271 | A C & D Pump Services Inc | pump repair | by the system | work, deliveries | 1127, 151 |
| 272 | 369 Ramen. Poke. Chinese. | restaurant | opens as something else | its building opens as market | -2607, 1003 |
| 273 | Abraxas Continuation High School | school | by the system | help out | -2444, -1608 |
| 274 | Tahkrai Thai | restaurant | by the system | eat | -2396, 2926 |
| 275 | Trader Joe's | supermarket | by the system | buy food | -28, 234 |
| 276 | AMC Poway 10 | cinema | opens as something else | its building opens as retail | -435, 597 |
| 277 | San Diego Optimum Pharmacy | pharmacy | by the system | buy bandages | -2401, 2910 |
| 278 | Midland Elementary School | school | by the system | help out | -214, -734 |
| 279 | Ding Tea | cafe | by the system | eat | -641, 307 |
| 280 | Poway Christian School | school | opens as something else | its building opens as counter | -2599, 126 |
| 281 | Little Miss Brewing | brewery | opens as something else | its building opens as asian, clinic, fitness | -2403, 2905 |
| 282 | Trident Veterinary Hospital | veterinary | by the system | get patched up | -2423, 2865 |
| 283 | Round Table Pizza | restaurant | by the system | eat | -333, 312 |
| 284 | Daycole's Flooring | flooring | by the system | new clothes | -2968, 891 |
| 285 | Xtend Barre | fitness centre | by the system | work out | -2404, 2900 |
| 286 | (animal boarding, in a house) | animal boarding | not yet | drawn as a house |  |
| 287 | Invictus | dojo | by the system | take a class | -2905, 915 |
| 288 | Harbor Freight Tools | hardware | by the system | new clothes | -441, 238 |
| 289 | Fish Delights | supermarket | opens as something else | its building opens as asian, sandwich, salon | -2963, 889 |
| 290 | The Burrito Factory | fast food | by the system | eat | -2408, 2886 |
| 291 | (a physiotherapist) | physiotherapist | by the system | get patched up | -2531, 930 |
| 292 | San Diego Judo & Jiu Jitsu | dojo | by the system | take a class | -2410, 2882 |
| 293 | Ju Feng Yuan Dumpling Cafe | restaurant | by the system | eat | -2411, 2876 |
| 294 | Ferguson Waterworks (Poway) | trade | opens as something else | its building opens as retail | -664, 2919 |
| 295 | (a physiotherapist) | physiotherapist | by the system | get patched up | -2909, 904 |
| 296 | Board & Brew | fast food | by the system | eat | -367, 499 |
| 297 | Mount Olive Lutheran Preschool | school | opens as something else | its building opens as church | 1081, 179 |
| 298 | Family Life Christian Fellowship Church | place of worship | opens as something else | its building opens as vacant, fitness | -2599, 69 |
| 299 | Wells Fargo | bank | by the system | bank your money | -2519, -2235 |
| 300 | iLoveKickboxing.com | fitness centre | opens as something else | its building opens as clinic | -2541, 930 |
| 301 | My Gym | indoor play | opens as something else | its building opens as asian, sandwich, salon | -2951, 884 |
| 302 | Christian Life Assembly | place of worship | by the system | light a candle, sit a while | 850, -1931 |
| 303 | Smart & Final | supermarket | by the system | buy food | -2676, 1026 |
| 304 | Chevron | fuel | by the system | buy food | -2532, 867 |
| 305 | Chevron | fuel | by the system | buy food | -2387, 2839 |
| 306 | Better Buzz Coffee Roasters | cafe | by the system | eat | -2158, 683 |
| 307 | ExtraMile | convenience | by the system | buy food | -2396, 2809 |
| 308 | Sport Clips | hairdresser | by the system | change your looks | -291, 538 |
| 309 | CorePower Yoga | fitness centre | by the system | work out | -2517, -2123 |
| 310 | Big 5 Sporting Goods | sports | by the system | new clothes | -2134, 569 |
| 311 | Target | department store | by the system | new clothes | -2358, -2274 |
| 312 | Pure Grooming | pet grooming | by the system | hold a puppy | -2941, 878 |
| 313 | Fire Station 3 | fire station | by the system | pay fines, deliveries | -2649, -1669 |
| 314 | (a dentist) | dentist | opens as something else | its building opens as nails, pizza, asian | -335, 294 |
| 315 | Dollar Tree | variety store | by the system | new clothes | -2137, 600 |
| 316 | Saint Michaels School | school | by the system | help out | -2182, -3966 |
| 317 | (a dentist) | dentist | by the system | get patched up | -2550, 936 |
| 318 | The Habit Burger Grill | fast food | by the system | eat | -367, 513 |
| 319 | Subway | fast food | opens as something else | its building opens as retail | -2139, 589 |
| 320 | Pina Smoothies | fast food | opens as something else | its building opens as retail | -2138, 545 |
| 321 | Lavender M Spa | massage | opens as something else | its building opens as market | -2739, 1015 |
| 322 | (an upholsterer) | upholsterer | opens as something else | its building opens as market | -2735, 1014 |
| 323 | Poway Fashion Hair | hairdresser | opens as something else | its building opens as market | -2717, 1013 |
| 324 | (a tailor) | tailor | opens as something else | its building opens as market | -2722, 1013 |
| 325 | (an insurance) | insurance | opens as something else | its building opens as classroom | -2623, 87 |
| 326 | Distiller's Outlet | alcohol | by the system | buy food | -2707, 1012 |
| 327 | (a kindergarten) | kindergarten | by the system | help out | -2933, 876 |
| 328 | Five Star Automotive Service Center | car repair | opens as something else | its building opens as retail, liquor | -2616, 3 |
| 329 | Hair Salon | hairdresser | by the system | change your looks | -335, 289 |
| 330 | Sushi Lounge | restaurant | by the system | eat | -2124, 662 |
| 331 | (a physiotherapist) | physiotherapist | by the system | get patched up | -2548, 806 |
| 332 | The Coffee Bean & Tea Leaf | cafe | by the system | eat | -2865, 898 |
| 333 | 1st Choice Pharmacy | pharmacy | by the system | buy bandages | -2549, 841 |
| 334 | Outback Steakhouse | restaurant | by the system | eat | -2515, -2098 |
| 335 | The Local Bite | fast food | by the system | eat | -2601, -60 |
| 336 | (a kindergarten) | kindergarten | by the system | help out | -2925, 876 |
| 337 | (a dentist) | dentist | by the system | get patched up | -2050, -3932 |
| 338 | City Dragon | restaurant | by the system | eat | -334, 286 |
| 339 | The Local Bottle Shop | convenience | opens as something else | its building opens as asian, retail, salon | -2603, -57 |
| 340 | Fancy Nails & Spa | beauty | by the system | a manicure | -302, 541 |
| 341 | Serrano's Mexican Food | fast food | by the system | eat | -2440, -2299 |
| 342 | (a watchmaker) | watchmaker | opens as something else | its building opens as nails, pizza, asian | -335, 283 |
| 343 | Ike's Love and Sandwiches | fast food | by the system | eat | -2435, -2295 |
| 344 | Poway Nails and Spa | beauty | by the system | a manicure | -335, 281 |
| 345 | Studio Mani | beauty | opens as something else | its building opens as market | -2749, 971 |
| 346 | 7-Eleven | convenience | by the system | buy food | -2614, -196 |
| 347 | Valley Elementary School | school | by the system | help out | -1058, 690 |
| 348 | Mount Olive Lutheran Church | place of worship | by the system | light a candle, sit a while | 1046, 198 |
| 349 | (a dentist) | dentist | opens as something else | its building opens as market | -2750, 966 |
| 350 | ALDI | supermarket | by the system | buy food | -408, 235 |
| 351 | Ultra Fuel | convenience | by the system | buy food | -2611, 942 |
| 352 | Antonio's Auto Care | car repair | opens as something else | its building opens as retail, market | -2621, 942 |
| 353 | Genie Car Wash | car wash | opens as something else | its building opens as retail, salon | -2451, -2096 |
| 354 | Tikka Lounge | restaurant | by the system | eat | -316, 545 |
| 355 | Baskin-Robbins | ice cream | by the system | eat | -395, 560 |
| 356 | Ultra Fuel | fuel | by the system | buy food | -2608, 930 |
| 357 | Blossom Cafe | cafe | by the system | eat | -2759, 946 |
| 358 | San Diego County Philatelic Library | library | by the system | pay fines, deliveries | -1208, 2193 |
| 359 | Subway | fast food | by the system | eat | -329, 547 |
| 360 | The Home Depot | doityourself | by the system | new clothes | 2, 2495 |
| 361 | Lele's Nails & Spa | beauty | by the system | a manicure | -2916, 874 |
| 362 | USA Ninja Challenge - Poway, CA | fitness centre | by the system | work out | -2909, 873 |
| 363 | (a music school) | music school | by the system | help out | -2900, 871 |
| 364 | Lowe's Garden Center | garden centre | by the system | new clothes | 207, 248 |
| 365 | Garden Road Elementary School | school | by the system | help out | 2183, 321 |
| 366 | In The Mix Yogurt | restaurant | by the system | eat | -358, 269 |
| 367 | Impact Martial Arts | dojo | by the system | take a class | -344, 269 |
| 368 | (a tax advisor) | tax advisor | opens as something else | its building opens as sweets, retail, fitness | -351, 269 |
| 369 | Cell Phone Repair | electronics repair | opens as something else | its building opens as sweets, retail, fitness | -364, 269 |
| 370 | Starbucks | cafe | by the system | eat | -389, 558 |
| 371 | Gurudwara San Diego | place of worship | by the system | light a candle, sit a while | -2881, 1157 |
| 372 | HomeGoods | houseware | by the system | new clothes | 7, 225 |
| 373 | U.S. Bank | bank | by the system | bank your money | -2819, 883 |
| 374 | Starbread | bakery | by the system | eat | -2846, 855 |
| 375 | PostalAnnex+ | post office | opens as something else | its building opens as sweets, retail, fitness | -376, 266 |
| 376 | Poway Integrity Automotive | car repair | opens as something else | its building opens as asian, retail, salon | -2634, -56 |
| 377 | Starbucks | cafe | opens as something else | its building opens as retail | -2400, -2266 |
| 378 | Pizza Studio | restaurant | by the system | eat | -384, 557 |
| 379 | Hallmark | gift | by the system | new clothes | -390, 266 |
| 380 | Winchell's Donut House | fast food | opens as something else | its building opens as market | -2607, 804 |
| 381 | Ipo BBQ | fast food | opens as something else | its building opens as market | -2613, 803 |
| 382 | Leslie's Pool Supplies | swimming pool | by the system | new clothes | -2423, -2138 |
| 383 | Jamba | fast food | by the system | eat | -373, 555 |
| 384 | Ma's House | restaurant | by the system | eat | -378, 555 |
| 385 | Joyee's Dumpling House | restaurant | by the system | eat | -2816, 825 |
| 386 | Luna Grill | restaurant | by the system | eat | -2418, -2146 |
| 387 | Dunn-Edwards Paints | paint | opens as something else | its building opens as market | -2716, 801 |
| 388 | Costco Food Court | food court | by the system | eat | 144, 2567 |
| 389 | Rosaria Pizza | restaurant | opens as something else | its building opens as market | -2700, 802 |
| 390 | Planet Fitness | fitness centre | opens as something else | its building opens as market | -2745, 801 |
| 391 | CVS Pharmacy | chemist | by the system | buy food | -2662, 791 |
| 392 | CFO | fuel | by the system | buy food | -2592, 869 |
| 393 | North Park Produce | supermarket | by the system | buy food | -2768, 807 |
| 394 | North Park Produce Bakery & Grill | fast food | opens as something else | its building opens as market | -2790, 813 |
| 395 | Mickey Cafagna Community Center | community centre | by the system | coffee | -1212, 700 |
| 396 | Cold Stone Creamery | ice cream | by the system | eat | -2384, -2230 |
| 397 | Famous Footwear | shoes | by the system | new clothes | -2408, -2156 |
| 398 | Chase | bank | by the system | bank your money | -2636, 868 |
| 399 | Mochinut | fast food | by the system | eat | -2385, -2221 |
| 400 | Circle K | convenience | by the system | buy food | -2615, 861 |
| 401 | Black Belt USA | dojo | by the system | take a class | -2399, -2164 |
| 402 | (a roofer) | roofer | by the system | work an hour, have your car seen to, deliveries | -1540, 1704 |
| 403 | Ner Tamid Synagogue | place of worship | by the system | light a candle, sit a while | -2444, -3738 |
| 404 | (an optician) | optician | by the system | work, deliveries | -2389, -2174 |
| 405 | Warehouse | industrial | by the system | work an hour, have your car seen to, deliveries | -1419, 2962 |
| 406 | Great Clips | hairdresser | by the system | change your looks | -2385, -2215 |
| 407 | Saint Michael Catholic Church | place of worship | by the system | light a candle, sit a while | -2273, -3926 |
| 408 | Pomerado Elementary School | school | by the system | help out | -2715, 241 |
| 409 | Painted Rock Elementary School | school | not yet | no building there | -280, -6176 |
| 410 | Burn Boot Camp | fitness centre | by the system | work out | -2380, -2191 |
| 411 | Costco | wholesale | by the system | buy food | 194, 2537 |
| 412 | Poway Community Swim Center | sports centre | by the system | work out | -1315, 741 |
| 413 | Twin Peaks Middle School | school | by the system | help out | 487, -2127 |
| 414 | Villa Capri | restaurant | by the system | eat | -2380, -2202 |
| 415 | Chaparral Elementary School | school | by the system | help out | -1484, -7075 |
| 416 | Lowe's | doityourself | by the system | new clothes | 142, 228 |
| 417 | Saint Gabriel Catholic Church of Poway | place of worship | by the system | light a candle, sit a while | 56, -2292 |
| 418 | (a kindergarten) | kindergarten | by the system | help out | -2513, -3794 |
| 419 | Palomar UC San Diego Health Poway | hospital | by the system | get patched up | -1957, -4070 |
| 420 | Meadowbrook Middle School | school | by the system | help out | -2833, -561 |
| 421 | Tierra Bonita Elementary School | school | not yet | no building there | 483, -2325 |
| 422 | The Lookout at Lake Poway | cafe | by the system | eat | 2019, -5164 |
| 423 | Poway High School | school | **by hand** | the campus: classrooms, halls, gym | 850, -4304 |

## Round it, the most seen first

| | Place | What it is | State | In the game | x, z |
|---|---|---|---|---|---|
| 1 | Oggi's Pizza and Brewing Co. | restaurant | by the system | eat | -5121, -610 |
| 2 | California Fish Grill | fast food | by the system | eat | -4439, -2131 |
| 3 | Olive Garden | restaurant | by the system | eat | -4430, -2046 |
| 4 | The Kebab Shop | fast food | by the system | eat | -4437, -2143 |
| 5 | Soapy Joe's | car wash | by the system | work an hour, have your car seen to, deliveries | -5718, 1381 |
| 6 | Huntington Learning Center | prep school | by the system | help out | -5104, -719 |
| 7 | James Coffee | cafe | by the system | eat | -5113, -710 |
| 8 | Chipotle | fast food | by the system | eat | -4442, -2167 |
| 9 | Salon Ardor | hairdresser | opens as something else | its building opens as clinic | -5119, -1951 |
| 10 | All Day Pet Hospital | veterinary | opens as something else | its building opens as asian | -5071, -614 |
| 11 | Sammy's Woodfire Pizza and Grille | restaurant | by the system | eat | -5770, 2623 |
| 12 | 7-Eleven | convenience | by the system | buy food | -5327, -272 |
| 13 | Mission Federal Credit Union | bank | by the system | bank your money | -5784, 2700 |
| 14 | Handel's Homemade Ice Cream Carmel Mountain | restaurant | by the system | eat | -4454, -2203 |
| 15 | Rubio's | fast food | by the system | eat | -3963, -6106 |
| 16 | Rubio's | fast food | by the system | eat | -5780, 2608 |
| 17 | Presotea | cafe | by the system | eat | -3704, -7141 |
| 18 | Blue Orchid Spa | massage | opens as something else | its building opens as clinic | -5113, -1949 |
| 19 | (a dentist) | dentist | opens as something else | its building opens as asian | -5069, -622 |
| 20 | LifeBridge Church | place of worship | by the system | light a candle, sit a while | -4209, -8135 |
| 21 | Firestone | car repair | opens as something else | its building opens as retail, clinic, sweets | -3944, -6161 |
| 22 | Navy Federal Credit Union | bank | by the system | bank your money | -3717, -7034 |
| 23 | Chroma Nails Lounge & Spa | beauty | by the system | a manicure | -4457, -2187 |
| 24 | Swift Repairs | electronics repair | opens as something else | its building opens as clinic | -5109, -1947 |
| 25 | (an optician) | optician | by the system | work, deliveries | -4458, -2171 |
| 26 | Chevron | fuel | by the system | buy food | -5153, -1887 |
| 27 | Zen Modern Asian Bistro | restaurant | by the system | eat | -5339, -277 |
| 28 | Meats & Eats | deli | by the system | eat | -3966, -6098 |
| 29 | Footwear etc. | shoes | by the system | new clothes | -3941, -6169 |
| 30 | California Pizza Kitchen | restaurant | by the system | eat | -4370, -2180 |
| 31 | Circle K | convenience | by the system | buy food | -3718, -6993 |
| 32 | Krispy Kreme | fast food | by the system | eat | -4446, -1990 |
| 33 | Submarina | fast food | by the system | eat | -3714, -7141 |
| 34 | Public House | restaurant | by the system | eat | -5801, 2703 |
| 35 | (a dentist) | dentist | by the system | get patched up | -5105, -1945 |
| 36 | Mobil | fuel | by the system | buy food | -3718, -6986 |
| 37 | Burros and Fries | restaurant | by the system | eat | -5733, 1365 |
| 38 | Sleep Number | bed | by the system | new clothes | -4520, -2117 |
| 39 | DHL | post office | opens as something else | its building opens as asian | -5072, -641 |
| 40 | Starbucks | cafe | by the system | eat | -4230, -8086 |
| 41 | (a physiotherapist) | physiotherapist | opens as something else | its building opens as asian | -5073, -647 |
| 42 | New York Bagels & Café | fast food | by the system | eat | -3951, -6066 |
| 43 | JD Non-Toxic Nail Spa | beauty | by the system | a manicure | -3968, -6090 |
| 44 | Jack in the Box | fast food | by the system | eat | -5071, -1995 |
| 45 | Stitch Veterinary Urgent Care and Surgery | veterinary | not yet | no building there | -5833, 2725 |
| 46 | 7-Eleven | convenience | opens as something else | its building opens as clinic | -5093, -1933 |
| 47 | Prime Smoke & Vape | tobacco | by the system | buy a drink | -3970, -6086 |
| 48 | 76 | fuel | by the system | buy food | -4370, -7090 |
| 49 | Chevron | fuel | by the system | buy food | -4437, -7029 |
| 50 | Cotijas Taco Shop | fast food | by the system | eat | -3727, -7141 |
| 51 | (a tailor) | tailor | by the system | change your jacket | -3741, -7113 |
| 52 | (a tax advisor) | tax advisor | by the system | work, deliveries | -3743, -7108 |
| 53 | Carmel Mountain Ranch Branch Library | library | by the system | pay fines, deliveries | -3623, -2398 |
| 54 | 24 Hour Fitness | fitness centre | by the system | work out | -4990, -2008 |
| 55 | Lumiere Salon | hairdresser | by the system | change your looks | -3741, -7118 |
| 56 | Impact-X | fitness centre | opens as something else | its building opens as asian | -5072, -658 |
| 57 | The Good Feet Store | shop | opens as something else | its building opens as office | -4534, -2040 |
| 58 | (dentist, in a house) | dentist | not yet | drawn as a house |  |
| 59 | (a dentist) | dentist | by the system | get patched up | -5323, -303 |
| 60 | Cherry Blossom Spa & Foot Reflexology | massage | by the system | rest | -3748, -7102 |
| 61 | Baskin-Robbins | ice cream | opens as something else | its building opens as office | -4541, -2045 |
| 62 | (art, in a house) | art | not yet | drawn as a house |  |
| 63 | Epic Wings N' Things | fast food | by the system | eat | -3677, -2505 |
| 64 | Giant Pizza NY Style Halal Food | restaurant | by the system | eat | -3973, -6078 |
| 65 | Cafe Luna | cafe | by the system | eat | -4454, -1933 |
| 66 | Evans Tire | tyres | opens as something else | its building opens as retail, office, nails | -5042, -2000 |
| 67 | Nova Nail Spa | beauty | opens as something else | its building opens as asian | -5061, -675 |
| 68 | Comerica Bank | bank | by the system | bank your money | -4417, -2282 |
| 69 | Shell | fuel | opens as something else | its building opens as retail, vacant | -2372, -6467 |
| 70 | Conways Irish Pub | bar | by the system | eat | -4462, -1934 |
| 71 | Stir Fresh Mongolian Grill | restaurant | by the system | eat | -3736, -7241 |
| 72 | The Nail Lounge & Spa | beauty | opens as something else | its building opens as clinic | -5319, -311 |
| 73 | Arco | fuel | by the system | buy food | -5734, 1316 |
| 74 | Sombrero Mexican Food | fast food | by the system | eat | -4471, -1935 |
| 75 | SalonCentric | hairdresser supply | opens as something else | its building opens as asian | -5042, -699 |
| 76 | Sesame Donuts | fast food | by the system | eat | -4480, -1935 |
| 77 | Fred Astaire | dance | opens as something else | its building opens as mexican, wings, sweets | -3674, -2515 |
| 78 | Quick Wok | restaurant | by the system | eat | -5048, -686 |
| 79 | Kangnam Korean BBQ | restaurant | by the system | eat | -3757, -7084 |
| 80 | HINAR Dessert Bar & Cafe | cafe | not yet | drawn as a house | -5836, 2696 |
| 81 | Hair Dynamics | hairdresser | opens as something else | its building opens as asian | -5043, -691 |
| 82 | Russian School of Mathematics | prep school | opens as something else | its building opens as clinic | -5313, -320 |
| 83 | Denny's | restaurant | by the system | eat | -3893, -6229 |
| 84 | Broken Yolk Cafe | restaurant | by the system | eat | -4339, -2158 |
| 85 | (repair, in a house) | repair | not yet | drawn as a house |  |
| 86 | Penasquitos Christian Preschool | school | opens as something else | its building opens as church | -5391, -2007 |
| 87 | ampm | convenience | by the system | buy food | -5731, 1286 |
| 88 | Subway | fast food | by the system | eat | -4489, -1935 |
| 89 | Shell Service Center | car repair | opens as something else | its building opens as retail, vacant | -2372, -6452 |
| 90 | Mimosa Nails & Spa | beauty | by the system | a manicure | -3671, -2522 |
| 91 | Sushi Gato | restaurant | by the system | eat | -4416, -2302 |
| 92 | Passport Health Rancho Bernardo Travel Clinic | clinic | by the system | get patched up | -3971, -6187 |
| 93 | Hope United Methodist Church in Rancho Bernardo | place of worship | by the system | light a candle, sit a while | -3873, -6006 |
| 94 | Trader Joe's | supermarket | by the system | buy food | -3735, -2433 |
| 95 | Shell | convenience | opens as something else | its building opens as retail, vacant | -2381, -6447 |
| 96 | Sherwin-Williams | paint | by the system | new clothes | -3749, -2457 |
| 97 | (an office) | office | by the system | work, deliveries | -5418, -184 |
| 98 | L&L Hawaiian Barbecue | fast food | by the system | eat | -3759, -2462 |
| 99 | Nékter Juice Bar | fast food | by the system | eat | -3764, -2465 |
| 100 | Sushi Kyodai | restaurant | by the system | eat | -3666, -2528 |
| 101 | Arco | fuel | by the system | buy food | -3715, -6920 |
| 102 | Flippin' Pizza | fast food | by the system | eat | -3768, -2467 |
| 103 | RB Center | commercial | not yet | no sort of room for it yet | -3646, -6920 |
| 104 | (a jeweller) | jeweller | by the system | new clothes | -3772, -2469 |
| 105 | Soma | clothes | by the system | new clothes | -3785, -2480 |
| 106 | Delhi Kitchen | restaurant | by the system | eat | -3776, -2471 |
| 107 | (an estate agent) | estate agent | by the system | work, deliveries | -3637, -6921 |
| 108 | Peñasquitos Lutheran Church | place of worship | by the system | light a candle, sit a while | -5404, -1993 |
| 109 | Valvoline | car repair | opens as something else | its building opens as retail | -2455, -6531 |
| 110 | Jessie's Bake Shop | bakery | by the system | eat | -3663, -2534 |
| 111 | Chico's | clothes | opens as something else | its building opens as market | -3735, -2412 |
| 112 | ATA Black Belt Academy | dojo | not yet | no building there | -5852, 2693 |
| 113 | Scripps Clinic Rancho Bernardo | clinic | by the system | get patched up | -3985, -3203 |
| 114 | Best Pizza and Brew | restaurant | by the system | eat | -4533, -1987 |
| 115 | (a lawyer) | lawyer | by the system | work, deliveries | -4320, -6584 |
| 116 | The Stand | restaurant | by the system | eat | -3783, -2565 |
| 117 | Mission Federal Credit Union | bank | by the system | bank your money | -3766, -6996 |
| 118 | Starbucks | cafe | by the system | eat | -4553, -2120 |
| 119 | Chase | bank | by the system | bank your money | -3818, -2497 |
| 120 | Yesenia’s Mexican Food | restaurant | by the system | eat | -3662, -2540 |
| 121 | Chevron | fuel | by the system | buy food | -4500, -1901 |
| 122 | Ila Dance Academy | dancing school | by the system | take a class | -3770, -7079 |
| 123 | FedEx Office | copyshop | by the system | work, deliveries | -3767, -6982 |
| 124 | Hand & Stone | massage | not yet | no building there | -5859, 2694 |
| 125 | Shiraz Persian Cuisine | restaurant | by the system | eat | -3312, -3586 |
| 126 | Goodwill | charity | by the system | new clothes | -2209, -4625 |
| 127 | Kung Fu Tea | cafe | by the system | eat | -4532, -1975 |
| 128 | Mostra Coffee | cafe | by the system | eat | -3780, -2573 |
| 129 | Champagne French Bakery Cafe | bakery | by the system | eat | -3739, -2400 |
| 130 | (a dentist) | dentist | opens as something else | its building opens as mexican, wings, sweets | -3661, -2548 |
| 131 | Firestone | car repair | opens as something else | its building opens as clinic, phone, nails | -3970, -6036 |
| 132 | Urban Thai | restaurant | by the system | eat | -4532, -1962 |
| 133 | See's Candies | confectionery | by the system | eat | -3778, -2581 |
| 134 | Cresta Bella | apartment | not yet | no sort of room for it yet | -5322, -1749 |
| 135 | Dragon | restaurant | by the system | eat | -3661, -2553 |
| 136 | Charm | restaurant | opens as something else | its building opens as market | -4215, -8024 |
| 137 | The UPS Store | post office | not yet | no building there | -5866, 2690 |
| 138 | Strength Spa | massage | by the system | rest | -5108, -5327 |
| 139 | (a music school) | music school | by the system | help out | -3778, -7078 |
| 140 | Fantastic Sams | hairdresser | by the system | change your looks | -3662, -2559 |
| 141 | Hope Christian Preschool | school | by the system | help out | -3895, -5970 |
| 142 | Greek Corner Cafe | restaurant | by the system | eat | -3731, -2363 |
| 143 | Happy Nails and Spa | beauty | not yet | no building there | -5873, 2691 |
| 144 | Petco | pet | opens as something else | its building opens as retail | -4541, -2345 |
| 145 | (an office) | office | by the system | work, deliveries | -5561, -316 |
| 146 | Shoe Repair | shoe repair | by the system | change your jacket | -3737, -2366 |
| 147 | Rancho Bernardo Branch Library | library | opens as something else | its building opens as classroom | -3762, -7179 |
| 148 | Brother’s Barber Shop | hairdresser | by the system | change your looks | -4608, 1616 |
| 149 | Sky Brows Threading Salon | beauty | by the system | change your looks | -3781, -7072 |
| 150 | Rubio's | fast food | by the system | eat | -3869, -2592 |
| 151 | Karate | dojo | opens as something else | its building opens as cafe, cleaners, retail | -3741, -2368 |
| 152 | Ulta Beauty | beauty | by the system | change your looks | -4560, -1990 |
| 153 | The Jerry Peterson Friends of the Library Bookshop | books | opens as something else | its building opens as classroom | -3767, -7167 |
| 154 | Study Room #1 | study room | by the system | help out | -3764, -7185 |
| 155 | Marco's Pizza | fast food | opens as something else | its building opens as market | -4201, -8022 |
| 156 | (a tax advisor) | tax advisor | opens as something else | its building opens as cafe, cleaners, retail | -3746, -2370 |
| 157 | Study Room #2 | study room | by the system | help out | -3765, -7187 |
| 158 | Be Yoga Welness | fitness centre | by the system | work out | -3784, -7074 |
| 159 | Study Room #3 | study room | by the system | help out | -3765, -7190 |
| 160 | Epic Wine and Spirits | alcohol | by the system | buy a drink | -4622, 1608 |
| 161 | uBreakiFix | electronics repair | opens as something else | its building opens as cafe, cleaners, retail | -3752, -2373 |
| 162 | Yoga Six | fitness centre | not yet | no building there | -5885, 2692 |
| 163 | ampm | convenience | by the system | buy food | -3723, -6896 |
| 164 | (a company) | company | by the system | work, deliveries | -5341, -5679 |
| 165 | Planet Ranch Spa | massage | by the system | rest | -3788, -7072 |
| 166 | (a company) | company | by the system | work, deliveries | -4742, -7081 |
| 167 | Jared | jewelry | by the system | new clothes | -3899, -2539 |
| 168 | Edelweiss Bakery | bakery | opens as something else | its building opens as market | -4190, -8018 |
| 169 | House of Black | cafe | by the system | eat | -4622, 1645 |
| 170 | (insurance, in a house) | insurance | not yet | drawn as a house |  |
| 171 | Habit Burger & Grill | fast food | by the system | eat | -3880, -2595 |
| 172 | Saint Bartholomews Episcopal Church | place of worship | by the system | light a candle, sit a while | -2015, -5388 |
| 173 | Duff’s Doggz | fast food | not yet | no building there | -3666, -2596 |
| 174 | Bernardo Pines Gym | fitness centre | by the system | work out | -3811, -8141 |
| 175 | Athleta | clothes | by the system | new clothes | -3761, -2375 |
| 176 | Carl's Jr. | fast food | by the system | eat | -3783, -6321 |
| 177 | KidStrong | fitness centre | by the system | work out | -4060, -5741 |
| 178 | Darbar Fine Indian Cuisine | restaurant | by the system | eat | -4066, -5728 |
| 179 | Pho Huang Express | restaurant | by the system | eat | -4054, -5756 |
| 180 | (a dentist) | dentist | opens as something else | its building opens as indian, spa, asian | -4069, -5722 |
| 181 | Eye Level Learning Center | prep school | opens as something else | its building opens as cafe, mexican, office | -4629, 1642 |
| 182 | Mission Federal Credit Union | bank | by the system | bank your money | -4294, -2165 |
| 183 | RB Sushi | restaurant | by the system | eat | -4073, -5715 |
| 184 | Tutu School | dancing school | opens as something else | its building opens as spa, retail, mexican | -4041, -5779 |
| 185 | (a healthcare) | healthcare | by the system | get patched up | -4198, -6789 |
| 186 | 7-Eleven | convenience | by the system | buy food | -3753, -6289 |
| 187 | Einstein Bros. Bagels | fast food | by the system | eat | -2251, -4662 |
| 188 | Bosmar Spa | massage | by the system | rest | -4037, -5786 |
| 189 | (an insurance) | insurance | by the system | work, deliveries | -4634, 1641 |
| 190 | (a dentist) | dentist | by the system | get patched up | -4013, -5804 |
| 191 | Japanese Auto Care | car repair | opens as something else | its building opens as retail | -4031, -6112 |
| 192 | 7-Eleven | convenience | by the system | buy food | -5204, -4989 |
| 193 | San Diego City Fire Station 42 | fire station | by the system | pay fines, deliveries | -3583, -2536 |
| 194 | 3CAT | vacant | not yet | no sort of room for it yet | -4035, -5792 |
| 195 | Dressed 2 Dance | dancing school | opens as something else | its building opens as spa | -4085, -5689 |
| 196 | Pac Trust Bank | bank | by the system | bank your money | -3766, -6632 |
| 197 | Bank of America | bank | by the system | bank your money | -3694, -6623 |
| 198 | Gardenia Spa | massage | by the system | rest | -4086, -5681 |
| 199 | LaBelle Nail Boutique | beauty | by the system | a manicure | -4640, 1641 |
| 200 | Fitness Together | fitness centre | opens as something else | its building opens as spa | -4087, -5676 |
| 201 | Circulation Desk | reception desk | not yet | no sort of room for it yet | -3779, -7179 |
| 202 | (a company) | company | by the system | work, deliveries | -4745, -7062 |
| 203 | Champelly | hairdresser | by the system | rest | -4088, -5668 |
| 204 | Boba Cafe Drive-Thru | kiosk | opens as something else | its building opens as cafe, burger | -3795, -6346 |
| 205 | New Waves Scrubs | clothes | opens as something else | its building opens as spa | -4089, -5661 |
| 206 | (an office) | office | by the system | work, deliveries | -5586, -237 |
| 207 | Staples | stationery | by the system | new clothes | -4556, -2303 |
| 208 | Ivy Leaf Education Center | educational institution | by the system | work, deliveries | -4008, -5821 |
| 209 | Mendocino Farms | restaurant | by the system | eat | -5864, 2589 |
| 210 | CVS Pharmacy | chemist | by the system | buy bandages | -3349, -3416 |
| 211 | (an engineer) | engineer | by the system | work, deliveries | -3848, -6357 |
| 212 | Domino's | fast food | by the system | eat | -5209, -4984 |
| 213 | F45 Training | fitness centre | opens as something else | its building opens as phone, nails, sweets | -4607, -2035 |
| 214 | Señor Tequero | fast food | by the system | eat | -4647, 1639 |
| 215 | Fish District | fast food | by the system | eat | -3892, -2598 |
| 216 | The Baked Bear | ice cream | by the system | eat | -4374, -2321 |
| 217 | (a company) | company | by the system | work, deliveries | -5474, -301 |
| 218 | (a kindergarten) | kindergarten | by the system | help out | -5805, 1357 |
| 219 | Barons Market | supermarket | by the system | buy food | -3801, -7057 |
| 220 | Bernardo Winery | bar | not yet | drawn as a house | -1128, -8100 |
| 221 | San Diego County Credit Union | bank | by the system | bank your money | -3834, -3048 |
| 222 | (a healthcare) | healthcare | by the system | get patched up | -4222, -6820 |
| 223 | (an alternative) | alternative | by the system | get patched up | -3854, -6359 |
| 224 | Mount Woodson Elementary School | school | by the system | help out | 7230, -8006 |
| 225 | Sunny Scoops | ice cream | opens as something else | its building opens as classroom | -3403, -3640 |
| 226 | Digital Memory Lab | hackerspace | opens as something else | its building opens as classroom | -3783, -7181 |
| 227 | Poway Jewelry and Loan | pawnbroker | opens as something else | its building opens as cafe, mexican, office | -4655, 1637 |
| 228 | Chase | bank | by the system | bank your money | -3676, -6692 |
| 229 | (a dentist) | dentist | by the system | get patched up | -5805, 1352 |
| 230 | Victor's Kafe | restaurant | by the system | eat | -5216, -4979 |
| 231 | Papa John's | fast food | by the system | eat | -5787, 1260 |
| 232 | U.S. Bank | bank | by the system | bank your money | -3749, -6712 |
| 233 | Starbucks | cafe | by the system | eat | -3779, -2368 |
| 234 | (a music school) | music school | by the system | help out | -5789, 1252 |
| 235 | Control Fitness Pilates | fitness centre | by the system | work out | -3802, -7067 |
| 236 | Royal Flowers & Events | florist | by the system | new clothes | -5790, 1244 |
| 237 | Phil's BBQ | restaurant | by the system | eat | -4293, -7094 |
| 238 | (a music school) | music school | by the system | help out | -3403, -3649 |
| 239 | Sonesta ES Suites | hotel | by the system | sleep | -3773, -3320 |
| 240 | Polished Beauty Bar | beauty | by the system | change your looks | -3995, -5849 |
| 241 | Floor & Decor | flooring | by the system | new clothes | -5063, -1835 |
| 242 | (a dentist) | dentist | opens as something else | its building opens as cafe, mexican, office | -4661, 1635 |
| 243 | Kim Nails | beauty | by the system | a manicure | -5806, 1347 |
| 244 | Cornerstone Home Lending | money lender | by the system | bank your money | -3861, -6361 |
| 245 | (a financial advisor) | financial advisor | by the system | work, deliveries | -3849, -6366 |
| 246 | The Cork and Craft | restaurant | by the system | eat | -4757, -7031 |
| 247 | National Weather Service - San Diego, CA | government | by the system | pay fines, deliveries | -4466, -6884 |
| 248 | Angelika Film Center & Cafe | cinema | opens as something else | its building opens as pets, cafe, mexican | -4382, -2360 |
| 249 | (a dentist) | dentist | by the system | get patched up | -3988, -6265 |
| 250 | Mama Cella's | restaurant | by the system | eat | -3747, -6310 |
| 251 | CVS Pharmacy | pharmacy | by the system | buy food | -4156, -8001 |
| 252 | Champion Lock & Safe | key cutter | by the system | work an hour, have your car seen to, deliveries | -3726, -6570 |
| 253 | Rancho Viejo | restaurant | by the system | eat | -3986, -5857 |
| 254 | Nutmeg Boutique | clothes | by the system | new clothes | -5807, 1342 |
| 255 | Dot to Dot Atelier | cooking school | by the system | help out | -3403, -3658 |
| 256 | Californias Taco Shop | restaurant | by the system | eat | -5223, -4975 |
| 257 | BevMo! | alcohol | opens as something else | its building opens as phone, nails, sweets | -4599, -1998 |
| 258 | Grand Journeys | travel agency | by the system | work, deliveries | -3806, -7064 |
| 259 | (a dentist) | dentist | by the system | get patched up | -3643, -6613 |
| 260 | (an estate agent) | estate agent | by the system | work, deliveries | -3856, -6367 |
| 261 | Clear Choice | hearing aids | by the system | work, deliveries | -3977, -5865 |
| 262 | (a doctors) | doctors | by the system | get patched up | -3865, -6362 |
| 263 | Refresh Coffee | cafe | opens as something else | its building opens as office | -5434, -347 |
| 264 | Budget | car rental | by the system | work, deliveries | -4113, -5863 |
| 265 | Sonesta ES Suites Carmel Mountain | hotel | by the system | sleep | -4581, -1911 |
| 266 | (a dentist) | dentist | by the system | get patched up | -3981, -6266 |
| 267 | Party City | party | opens as something else | its building opens as phone, nails, sweets | -4606, -2019 |
| 268 | Cell Phone Repair | mobile phone | by the system | a new number | -4694, 1595 |
| 269 | Colony Cleaners & Tailors | dry cleaning | by the system | change your jacket | -3789, -2365 |
| 270 | Pro Barber | hairdresser | by the system | change your looks | -3971, -5870 |
| 271 | (a dentist) | dentist | by the system | get patched up | -3868, -6363 |
| 272 | Los Peñasquitos Elementary School | school | by the system | help out | -5806, -1072 |
| 273 | Avis | car rental | by the system | work, deliveries | -4107, -5863 |
| 274 | Dance & Company Performing Arts Studio | dance | opens as something else | its building opens as classroom | -3403, -3667 |
| 275 | (an estate agent) | estate agent | by the system | work, deliveries | -5159, -278 |
| 276 | Los Primos | fast food | by the system | eat | -3744, -6315 |
| 277 | Skin by Nesrin | beauty | by the system | change your looks | -3809, -7061 |
| 278 | San Diego Blood Bank | blood donation | by the system | get patched up | -5804, 1318 |
| 279 | TJ Maxx | department store | by the system | new clothes | -4566, -2259 |
| 280 | (an alternative) | alternative | opens as something else | its building opens as liquor, pets, mexican | -5228, -4971 |
| 281 | Tae Kwon Do | dojo | by the system | take a class | -4677, 1631 |
| 282 | Ivy Park at Sabre Springs | social facility | by the system | coffee | -3950, 1454 |
| 283 | RB Medical Dental Building | commercial | not yet | no sort of room for it yet | -3855, -6371 |
| 284 | (a doctors) | doctors | by the system | get patched up | -4208, -6836 |
| 285 | San Rafael Catholic Church | place of worship | by the system | light a candle, sit a while | -3882, -7403 |
| 286 | Nutmeg Bakery & Cafe | cafe | by the system | eat | -5808, 1327 |
| 287 | (an accountant) | accountant | by the system | work, deliveries | -3871, -6364 |
| 288 | (an estate agent) | estate agent | by the system | work, deliveries | -3861, -6369 |
| 289 | Fandory Factory | educational institution | by the system | work, deliveries | -3631, -6613 |
| 290 | Starbucks | cafe | opens as something else | its building opens as market | -2459, -6382 |
| 291 | (a photographer) | photographer | by the system | new clothes | -3815, -7046 |
| 292 | (a dentist) | dentist | by the system | get patched up | -3874, -6364 |
| 293 | (an optometrist) | optometrist | by the system | get patched up | -5798, 1280 |
| 294 | Chicken Charlie's Table | restaurant | opens as something else | its building opens as market | -2525, -6426 |
| 295 | Thai2You | restaurant | by the system | eat | -5231, -4968 |
| 296 | RB Donuts | fast food | by the system | eat | -3742, -6320 |
| 297 | (a dentist) | dentist | by the system | get patched up | -3854, -6376 |
| 298 | Sprouts Farmers Market | supermarket | by the system | buy food | -2186, -4803 |
| 299 | Odies Grooming | pet grooming | by the system | hold a puppy | -5233, -4967 |
| 300 | (a dentist) | dentist | by the system | get patched up | -3866, -6372 |
| 301 | (a consulting) | consulting | opens as something else | its building opens as clinic | -3990, -6282 |
| 302 | McDonald's | fast food | by the system | eat | -3854, -2425 |
| 303 | (a dentist) | dentist | by the system | get patched up | -3842, -6387 |
| 304 | VIP MedSpa Clinic | beauty | opens as something else | its building opens as clinic | -3983, -6279 |
| 305 | Vons | supermarket | not yet | no building there | -5931, 2719 |
| 306 | (an alternative) | alternative | by the system | get patched up | -3846, -6384 |
| 307 | (an alternative) | alternative | by the system | get patched up | -3816, -7055 |
| 308 | Costco | wholesale | by the system | buy food | -4040, -3047 |
| 309 | Meenal’s Academy of Performing Arts - MAPA | dance | opens as something else | its building opens as liquor, pets, mexican | -5235, -4965 |
| 310 | CAVA | restaurant | by the system | eat | -4356, -2317 |
| 311 | Golden Spoon | fast food | by the system | eat | -3820, -7037 |
| 312 | Happy Tune Music Studio | musical instrument | by the system | new clothes | -3644, -6586 |
| 313 | Albertsons | supermarket | by the system | buy food | -2477, -6390 |
| 314 | Jack in the Box | fast food | by the system | eat | -3762, -6375 |
| 315 | (an optometrist) | optometrist | by the system | get patched up | -3950, -2222 |
| 316 | McDonald's | fast food | by the system | eat | -4074, -5884 |
| 317 | Dairy Queen | fast food | by the system | eat | -3945, -2217 |
| 318 | (a dentist) | dentist | by the system | get patched up | -3860, -6378 |
| 319 | Robert's Jalapeños | fast food | by the system | eat | -3940, -2211 |
| 320 | Ginza Sushi | restaurant | by the system | eat | -3738, -6328 |
| 321 | VIP Nails Spa | beauty | by the system | a manicure | -3935, -2206 |
| 322 | (a dentist) | dentist | by the system | get patched up | -3979, -6281 |
| 323 | Rancho Bernardo Pet Hospital | veterinary | by the system | get patched up | -3966, -5897 |
| 324 | Rancho Bernardo Post Office | post office | by the system | pay fines, deliveries | -3646, -6280 |
| 325 | Village Mail and Move | postal | opens as something else | its building opens as market | -2524, -6415 |
| 326 | (a therapist) | therapist | opens as something else | its building opens as clinic | -3964, -6273 |
| 327 | Supercuts | hairdresser | by the system | change your looks | -3930, -2200 |
| 328 | (an alternative) | alternative | by the system | get patched up | -3985, -6285 |
| 329 | (a lawyer) | lawyer | opens as something else | its building opens as clinic | -3968, -6276 |
| 330 | Rancho Bernardo Annex Post Office | post office | by the system | pay fines, deliveries | -3738, -6801 |
| 331 | (a dentist) | dentist | by the system | get patched up | -3923, -2192 |
| 332 | Boto Sushi | restaurant | by the system | eat | -3916, -2182 |
| 333 | Westside Cleaners & Laundry | laundry | by the system | change your jacket | -5240, -4962 |
| 334 | Oi Asian Fusion | restaurant | by the system | eat | -3925, -2197 |
| 335 | Cindy's Nails | beauty | opens as something else | its building opens as market | -4105, -8003 |
| 336 | Shell | fuel | by the system | buy food | -3833, -2797 |
| 337 | Instant Replay | bar | opens as something else | its building opens as market | -4100, -8002 |
| 338 | (a dentist) | dentist | by the system | get patched up | -3973, -6280 |
| 339 | (a healthcare) | healthcare | by the system | get patched up | -3854, -6385 |
| 340 | American Cancer Discovery Shop | second hand | by the system | new clothes | -3620, -6605 |
| 341 | UCSD Rancho Bernardo Research Clinic | research | by the system | work, deliveries | -3851, -6390 |
| 342 | (a dentist) | dentist | by the system | get patched up | -3864, -6380 |
| 343 | Hometown Taste | restaurant | by the system | eat | -3737, -6340 |
| 344 | United States Post Office | post office | opens as something else | its building opens as market | -4367, -2544 |
| 345 | (a doctors) | doctors | by the system | get patched up | -5807, 1287 |
| 346 | La Jolla Funding Group, LLC | money lender | by the system | bank your money | -3651, -6570 |
| 347 | Corinthian Title Companuy | money lender | by the system | bank your money | -3625, -6593 |
| 348 | (an estate agent) | estate agent | by the system | work, deliveries | -3642, -6576 |
| 349 | Hair By Caylynn | hairdresser | by the system | change your looks | -3867, -6381 |
| 350 | (a dentist) | dentist | by the system | get patched up | -3826, -7036 |
| 351 | Green Valley Church | place of worship | by the system | light a candle, sit a while | -3024, -2994 |
| 352 | E Med Spa | massage | by the system | rest | -3827, -7031 |
| 353 | (a doctors) | doctors | by the system | get patched up | -3858, -6387 |
| 354 | UC San Diego Health Community Pharmacy | pharmacy | opens as something else | its building opens as clinic | -4775, -6900 |
| 355 | Wells Fargo | bank | by the system | bank your money | -3662, -6779 |
| 356 | Shell | fuel | by the system | buy food | -3963, -2258 |
| 357 | Golden Touch Nails & Spa | beauty | by the system | a manicure | -5245, -4959 |
| 358 | (an engineer) | engineer | by the system | work, deliveries | -3870, -6381 |
| 359 | (a healthcare) | healthcare | by the system | get patched up | -3962, -6278 |
| 360 | (an alternative) | alternative | by the system | get patched up | -3979, -6289 |
| 361 | (an insurance) | insurance | opens as something else | its building opens as clinic | -3966, -6282 |
| 362 | (an estate agent) | estate agent | by the system | work, deliveries | -3644, -6308 |
| 363 | Islands | restaurant | by the system | eat | -3834, -2894 |
| 364 | Burma Place | restaurant | by the system | eat | -3732, -6350 |
| 365 | ProfessioNail and Spa | beauty | opens as something else | its building opens as market | -2524, -6406 |
| 366 | (an insurance) | insurance | by the system | work, deliveries | -3828, -6423 |
| 367 | (a sculptor) | sculptor | opens as something else | its building opens as barber | -4340, -3024 |
| 368 | Timely Health | clinic | by the system | get patched up | -3092, -3073 |
| 369 | BH Hair Art | hairdresser | by the system | change your looks | -5809, 1309 |
| 370 | (a doctors) | doctors | by the system | get patched up | -3863, -6387 |
| 371 | CoreBody Pilates Plus | fitness centre | opens as something else | its building opens as liquor, pets, mexican | -5250, -4954 |
| 372 | Arthur Murray Dance Center | dance | by the system | take a class | -3642, -6316 |
| 373 | Means Financial & Insurance Services, Inc. | money lender | by the system | bank your money | -3637, -6571 |
| 374 | (a healthcare) | healthcare | by the system | get patched up | -3972, -6288 |
| 375 | Ralphs | supermarket | by the system | buy food | -3797, -2326 |
| 376 | Rancho Bernardo Community Presbyterian Church | place of worship | not yet | no building there | -2447, -6729 |
| 377 | (a dentist) | dentist | by the system | get patched up | -3866, -6387 |
| 378 | The UPS Store | post office | opens as something else | its building opens as asian, nails, barber | -3907, -2192 |
| 379 | (an engineer) | engineer | by the system | work, deliveries | -3859, -6391 |
| 380 | Stretch U | fitness centre | by the system | work out | -3633, -6327 |
| 381 | Panda Express | fast food | by the system | eat | -3833, -3019 |
| 382 | PKI Sushi | restaurant | by the system | eat | -3648, -6317 |
| 383 | Papa John's | fast food | opens as something else | its building opens as market | -2519, -6399 |
| 384 | Center for the Protection of Inherent Rights | ngo | by the system | work, deliveries | -3638, -6564 |
| 385 | Naturally Desi | fast food | by the system | eat | -3638, -6328 |
| 386 | Tresses Salon | hairdresser | by the system | change your looks | -3630, -6334 |
| 387 | Phenix | beauty | opens as something else | its building opens as market | -2211, -4800 |
| 388 | Panera Bread | fast food | by the system | eat | -3880, -2801 |
| 389 | Hour Lashes | beauty | by the system | change your looks | -3834, -7025 |
| 390 | UC San Diego Health | clinic | by the system | get patched up | -4778, -6880 |
| 391 | Chevron | fuel | by the system | buy food | -3749, -6408 |
| 392 | Omni Lashes | beauty | by the system | change your looks | -3903, -2195 |
| 393 | Incredible Café | restaurant | by the system | eat | -3836, -7015 |
| 394 | Tandoori Xpress | restaurant | by the system | eat | -5259, -4945 |
| 395 | Pitstop Autoglass + Winshield Repair Service Center® | car repair | by the system | work an hour, have your car seen to, deliveries | -3862, -2402 |
| 396 | Jersey Mike's Subs | fast food | by the system | eat | -5290, -4971 |
| 397 | High Country Barbershop | hairdresser | by the system | change your looks | -5286, -4965 |
| 398 | Which Wich? | fast food | by the system | eat | -4095, -2281 |
| 399 | (a dentist) | dentist | opens as something else | its building opens as sandwich, barber, asian | -5281, -4960 |
| 400 | Iron Wok | fast food | by the system | eat | -3626, -6347 |
| 401 | Dirty Dogs | pet grooming | by the system | hold a puppy | -3899, -2199 |
| 402 | Spoon Thai | restaurant | opens as something else | its building opens as market | -2219, -4800 |
| 403 | Kelly’s Pub | pub | by the system | eat | -5264, -4941 |
| 404 | Starbucks | cafe | opens as something else | its building opens as market | -2516, -6390 |
| 405 | Dubu San Diego Tofu Company | restaurant | by the system | eat | -3664, -6323 |
| 406 | Sapphire Indian Cuisine | restaurant | by the system | eat | -3645, -6544 |
| 407 | (a company) | company | by the system | work, deliveries | -4420, -6632 |
| 408 | California Bank & Trust | bank | by the system | bank your money | -3819, -6489 |
| 409 | Miranda K Fitness | fitness centre | by the system | work out | -3621, -6342 |
| 410 | EverSun | beauty | by the system | change your looks | -3896, -2202 |
| 411 | McDonald's | fast food | by the system | eat | -5898, 2580 |
| 412 | Valentine's Nails Spa | beauty | opens as something else | its building opens as market | -2227, -4804 |
| 413 | Mattress Firm | bed | by the system | new clothes | -4121, -2235 |
| 414 | Laasya School of Dance | dance | by the system | take a class | -3624, -6353 |
| 415 | UC San Diego Health Express Care | clinic | by the system | get patched up | -4797, -6894 |
| 416 | Sephora | cosmetics | opens as something else | its building opens as asian, sandwich | -4094, -2292 |
| 417 | U.S. Bank | bank | opens as something else | its building opens as market | -3808, -2291 |
| 418 | Ark Massage Spa | massage | by the system | rest | -3622, -6362 |
| 419 | Chick-fil-A | fast food | by the system | eat | -4252, -2190 |
| 420 | (an estate agent) | estate agent | by the system | work, deliveries | -3619, -6351 |
| 421 | Barrel Riot | restaurant | by the system | eat | -3648, -6353 |
| 422 | (a dentist) | dentist | opens as something else | its building opens as market | -2234, -4805 |
| 423 | Plaza Hair Salon | hairdresser | by the system | change your looks | -3621, -6367 |
| 424 | RB Town Center | mall | not yet | no sort of room for it yet | -3563, -6698 |
| 425 | Round Table Pizza | restaurant | by the system | eat | -3688, -6340 |
| 426 | Valvoline | car repair | opens as something else | its building opens as salon, asian, cleaners | -3828, -2744 |
| 427 | Carmel Mountain Ranch/Sabre Springs Recreation Center | sports hall | by the system | work out | -5258, -776 |
| 428 | Bernardo Nails | beauty | by the system | a manicure | -3619, -6371 |
| 429 | (a dentist) | dentist | opens as something else | its building opens as asian, cleaners, spa | -3616, -6360 |
| 430 | Chinese Family for Christ Church | place of worship | opens as something else | its building opens as retail | -4004, -5944 |
| 431 | Perlman Clinic++ | clinic | by the system | get patched up | -3843, -2262 |
| 432 | U.S. Bank | bank | by the system | bank your money | -3850, -2252 |
| 433 | J&E Cleaners | dry cleaning | by the system | change your jacket | -3618, -6376 |
| 434 | European Wax Center | beauty | by the system | change your looks | -3835, -2276 |
| 435 | MyPoint Credit Union Rancho Bernardo | bank | by the system | bank your money | -3664, -6350 |
| 436 | GameStop | video games | by the system | new clothes | -3855, -2248 |
| 437 | Kumon | prep school | opens as something else | its building opens as asian, cleaners, spa | -3615, -6365 |
| 438 | Hallmark | gift | by the system | new clothes | -3829, -2289 |
| 439 | The UPS Store | post office | by the system | pay fines, deliveries | -3617, -6381 |
| 440 | BB Acting Studio | training | opens as something else | its building opens as asian, cleaners, spa | -3613, -6370 |
| 441 | Merle Norman | cosmetics | opens as something else | its building opens as cafe | -3644, -6365 |
| 442 | Lashes Desire | beauty | opens as something else | its building opens as bank | -3670, -6352 |
| 443 | Rancho Bernardo Senior Services | social facility | opens as something else | its building opens as asian, cleaners, spa | -3612, -6374 |
| 444 | Ellen Browning Scripps (EBS) Elementary School | school | not yet | no building there | -4404, 3316 |
| 445 | The Home Depot | doityourself | by the system | new clothes | -3718, -2750 |
| 446 | RB Shoe Repair | shoe repair | opens as something else | its building opens as bank | -3677, -6351 |
| 447 | Morning Creek Elementary School | school | by the system | help out | -5653, 772 |
| 448 | (a dentist) | dentist | by the system | get patched up | -3916, -6680 |
| 449 | The Golf Bar | bar | by the system | eat | -3618, -6388 |
| 450 | Compa Coffee Roasters | coffee | by the system | eat | -3851, -7015 |
| 451 | Silvergate Medical | clinic | opens as something else | its building opens as asian, cleaners, spa | -3611, -6379 |
| 452 | Bank of America | bank | by the system | bank your money | -3935, -2301 |
| 453 | San Diego County Credit Union | bank | by the system | bank your money | -3551, -6616 |
| 454 | Costco Gasoline | fuel | by the system | buy food | -3945, -2886 |
| 455 | IHOP | restaurant | by the system | eat | -3703, -6411 |
| 456 | Belmont Village Senior Living Sabre Springs | social facility | opens as something else | its building opens as flat | -5865, 501 |
| 457 | Dingeman Elementary School | school | by the system | help out | -5276, 2855 |
| 458 | Code Ninjas | training | opens as something else | its building opens as market | -3593, -6404 |
| 459 | Short Music Store | music | by the system | new clothes | -3268, -3005 |
| 460 | Bushfire Kitchen | restaurant | by the system | eat | -3562, -6599 |
| 461 | El Misa Cafe | cafe | opens as something else | its building opens as market | -3614, -6408 |
| 462 | Roberto's Taco Shop RB | fast food | opens as something else | its building opens as market | -3613, -6415 |
| 463 | Chinese Bible Church of San Diego - Main Campus - Building 2 | place of worship | by the system | light a candle, sit a while | -3192, -2959 |
| 464 | (a kindergarten) | kindergarten | by the system | help out | -3870, 1468 |
| 465 | The Church at Rancho Bernardo | place of worship | opens as something else | its building opens as market | -4006, -6639 |
| 466 | San Diego Gymnastics & Parkour | fitness centre | by the system | work out | -3542, -6626 |
| 467 | Costco Tire Center | tyres | opens as something else | its building opens as cafe, mexican, office | -3829, -2968 |
| 468 | Vons | supermarket | by the system | buy food | -3474, -6739 |
| 469 | CVS Pharmacy | chemist | by the system | buy food | -3600, -6442 |
| 470 | North City Presbyterian Church | church | by the system | light a candle, sit a while | -3875, 1421 |
| 471 | Kaiser Permanente Rancho Bernardo Medical Offices | clinic | opens as something else | its building opens as office | -3846, -7231 |
| 472 | Manna's Martial Arts | school | by the system | help out | -3489, -3052 |
| 473 | Chinese Bible Church of San Diego - Main Campus - Building 1 | place of worship | by the system | light a candle, sit a while | -3305, -2985 |
| 474 | The Shop Pizza + Cocktails | restaurant | by the system | eat | -3516, -6625 |
| 475 | (an office) | office | by the system | work, deliveries | -4392, -3963 |
| 476 | The Gym | fitness centre | by the system | work out | -3500, -6667 |
| 477 | Casa Lahori | restaurant | by the system | eat | -3512, -6628 |
| 478 | Aura Tobacco | e-cigarette | by the system | buy a drink | -3586, -6770 |
| 479 | SiDNY's Bagels & Deli | deli | by the system | eat | -3508, -6633 |
| 480 | BHC Chicken | restaurant | by the system | eat | -3504, -6637 |
| 481 | Summer’s Deli | deli | by the system | eat | -5581, -6615 |
| 482 | Town Center Cleaners | dry cleaning | by the system | change your jacket | -3584, -6774 |
| 483 | Rancho Bernardo Middle School | school | by the system | help out | -2442, -4212 |
| 484 | Verizon | mobile phone | by the system | a new number | -3963, -2433 |
| 485 | The Westwood Club | sports centre | by the system | work out | -4567, -7551 |
| 486 | Companion Care Veterinary Hospital | veterinary | by the system | get patched up | -3565, -6499 |
| 487 | Starbucks | cafe | opens as something else | its building opens as market | -3493, -6742 |
| 488 | (a company) | company | by the system | work, deliveries | -5258, -5190 |
| 489 | Beauty By Dolly | hairdresser | opens as something else | its building opens as retail, cafe, clinic | -4119, -2333 |
| 490 | In-N-Out Burger | fast food | by the system | eat | -3976, -2399 |
| 491 | (an estate agent) | estate agent | by the system | work, deliveries | -3574, -6542 |
| 492 | Deerwood Leasing Office | commercial | not yet | no sort of room for it yet | -5684, -5155 |
| 493 | Rolling Hills Elementary School | school | by the system | help out | -5335, -3317 |
| 494 | China Fun | restaurant | by the system | eat | -3581, -6787 |
| 495 | El Pollo Loco | fast food | by the system | eat | -3903, -2357 |
| 496 | Westwood Elementary School | school | by the system | help out | -4824, -7755 |
| 497 | Jamba | fast food | by the system | eat | -4117, -2339 |
| 498 | Shoal Creek Elementary School | school | by the system | help out | -4397, -842 |
| 499 | claire's | fashion accessories | by the system | new clothes | -4115, -2342 |
| 500 | GOLFTEC | training | by the system | help out | -3553, -6572 |
| 501 | Turtleback Elementary School | school | by the system | help out | -4853, -4905 |
| 502 | Pho Ca Dao & Grill | restaurant | by the system | eat | -3881, -6981 |
| 503 | Courtyard San Diego Rancho Bernardo | hotel | by the system | sleep | -4000, -6438 |
| 504 | Tutti Frutti | ice cream | by the system | eat | -4113, -2348 |
| 505 | Sony | commercial | not yet | no sort of room for it yet | -5189, -6111 |
| 506 | Unicorn Jewelry & Watch Boutique | jewelry | by the system | new clothes | -3579, -6519 |
| 507 | Highland Ranch Elementary School | school | by the system | help out | -3427, -2626 |
| 508 | (a company) | company | by the system | work, deliveries | -3842, -7210 |
| 509 | Taco Bell | fast food | by the system | eat | -4200, -2202 |
| 510 | Soloma Medical Center | clinic | by the system | get patched up | -3551, -6558 |
| 511 | Flowers a la Carte | florist | by the system | new clothes | -4226, -2207 |
| 512 | (a dentist) | dentist | by the system | get patched up | -4129, -2337 |
| 513 | Sport Clips | hairdresser | by the system | change your looks | -3575, -6795 |
| 514 | Curry and More | restaurant | by the system | eat | -3881, -6997 |
| 515 | Swadeshi Indian Grocery Store | supermarket | by the system | buy food | -3548, -6546 |
| 516 | Pizza Hut | restaurant | by the system | eat | -3881, -7003 |
| 517 | T.O Nailology | beauty | by the system | a manicure | -3568, -6795 |
| 518 | Mount Woodson Fire Station #86 | fire station | by the system | pay fines, deliveries | 7297, -5346 |
| 519 | The Coffee Bean & Tea Leaf | cafe | by the system | eat | -3966, -2663 |
| 520 | (a tailor) | tailor | by the system | change your jacket | -3563, -6796 |
| 521 | Bernardo Heights Middle School | school | by the system | help out | -2789, -4131 |
| 522 | Barnes & Noble | books | by the system | new clothes | -4107, -2369 |
| 523 | The Kebab Shop | fast food | by the system | eat | -3524, -6789 |
| 524 | PostalAnnex | post office | by the system | pay fines, deliveries | -3558, -6796 |
| 525 | (an optician) | optician | by the system | work, deliveries | -3529, -6794 |
| 526 | (a dentist) | dentist | by the system | get patched up | -3540, -6800 |
| 527 | Strands Salon | hairdresser | by the system | change your looks | -3553, -6799 |
| 528 | Division of the State Architect | government | by the system | pay fines, deliveries | -5561, -5969 |
| 529 | Creekside Elementary School | school | by the system | help out | -3916, 1773 |
| 530 | Seven Spears | dojo | by the system | take a class | -3547, -6800 |
| 531 | At Home | department store | by the system | new clothes | -3987, -2748 |
| 532 | Rancho Bernardo Inn | hotel | by the system | sleep | -2952, -7875 |
| 533 | (a tax advisor) | tax advisor | by the system | work, deliveries | -3970, -2665 |
| 534 | Veranda Restaurant & Bar | restaurant | opens as something else | its building opens as lobby | -2961, -7883 |
| 535 | UBS | bank | by the system | bank your money | -3963, -7072 |
| 536 | AVANT Restaurant | restaurant | opens as something else | its building opens as lobby | -2977, -7887 |
| 537 | F.Y. eyes | shop | opens as something else | its building opens as cafe, office, vacant | -3975, -2666 |
| 538 | Marshalls | department store | by the system | new clothes | -4167, -2354 |
| 539 | Dick's Sporting Goods | sports | by the system | new clothes | -4279, -2334 |
| 540 | (storage rental, in a house) | storage rental | not yet | drawn as a house |  |
| 541 | Gymnasium | sports hall | by the system | work out | -2813, -4103 |
| 542 | (an alternative) | alternative | opens as something else | its building opens as cafe, office, vacant | -3982, -2668 |
| 543 | Ross | department store | by the system | new clothes | -4112, -2407 |
| 544 | Palomar College Rancho Bernardo Education Center | university | by the system | help out | -5063, -6977 |
| 545 | (an office) | office | by the system | work, deliveries | -5359, -6900 |
| 546 | The Spa at Rancho Bernardo Inn | massage | opens as something else | its building opens as lobby | -3101, -8003 |
| 547 | Hilton Garden Inn | hotel | by the system | sleep | -3910, -7273 |
| 548 | (a company) | company | by the system | work, deliveries | -5792, -6076 |
| 549 | 24 Hour Fitness | fitness centre | by the system | work out | -3900, -7142 |
| 550 | (a company) | company | by the system | work, deliveries | -5605, 2123 |
| 551 | SecureSpace Self Storage Rancho Penasquitos | storage rental | not yet | no building there | -5971, -270 |
| 552 | Nordstrom Rack | clothes | by the system | new clothes | -4066, -2488 |
| 553 | Nothing Bundt Cakes | pastry | by the system | eat | -4239, -2324 |
| 554 | Total Wine | alcohol | by the system | buy food | -4053, -2533 |
| 555 | Banana Republic Factory Outlet | clothes | by the system | new clothes | -4101, -2449 |
| 556 | Sprouts Farmers Market | supermarket | by the system | buy food | -4216, -2348 |
| 557 | Michaels | craft | by the system | new clothes | -4021, -2667 |
| 558 | T-Mobile | mobile phone | by the system | a new number | -4031, -2631 |
| 559 | OshKosh B'gosh | clothes | by the system | new clothes | -4022, -2644 |
| 560 | AT&T | mobile phone | by the system | a new number | -4039, -2604 |
| 561 | GNC | nutrition supplements | opens as something else | its building opens as phone, retail, cafe | -4041, -2597 |
| 562 | (a healthcare) | healthcare | opens as something else | its building opens as phone, retail, cafe | -4041, -2589 |
| 563 | Sally Beauty | hairdresser supply | by the system | new clothes | -4044, -2578 |
| 564 | Central Plant Club | fitness centre | by the system | work out | -4924, -6411 |
| 565 | Cafeteria | food court | by the system | eat | -2852, -3862 |
| 566 | Performing Arts Center | theatre | by the system | coffee | -2800, -4034 |
| 567 | Rancho Bernardo High School | school | by the system | help out | -2828, -3738 |
