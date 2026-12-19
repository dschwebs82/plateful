// Restaurant items. Starbucks U.S. numbers as listed by starbucksnutrition.org (checked Nov 7, 2026) and, for food and
// nearly all Grande drinks, cross-checked against calorieorder.com (Oct 4, 2026). Standard recipes; custom milk or syrup changes them.
// Food: name, grams, kcal, fat, saturated fat, sodium mg, carbs, fiber, sugar, protein, search words
const SB_FOOD = [
['Bacon, Gouda & Egg Sandwich',120,360,18,6,710,35,1,2,18,'breakfast'],
['Double-Smoked Bacon, Cheddar & Egg Sandwich',148,500,27,13,960,43,2,8,21,'breakfast croissant'],
['Sausage, Cheddar & Egg Sandwich',157,480,29,10,890,34,1,2,18,'breakfast muffin'],
['Turkey Bacon, Cheddar & Egg White Sandwich',142,260,9,3.5,600,30,2,2,17,'breakfast muffin'],
['Egg, Pesto & Mozzarella Sandwich',146,390,16,6,790,36,2,1,21,'breakfast'],
['Impossible Breakfast Sandwich',150,420,22,8,800,36,3,4,21,'sausage egg'],
['Bacon, Sausage & Egg Wrap',214,640,33,13,1050,57,2,2,27,'breakfast burrito'],
['Spinach, Feta & Egg White Wrap',159,290,8,3.5,840,34,3,5,20,'breakfast burrito'],
['Chicken Bacon Protein Pocket',124,310,13,5,880,29,4,3,20,'breakfast'],
['Bacon & Gruyère Egg Bites',130,300,20,12,680,9,0,2,19,'breakfast'],
['Egg White & Roasted Red Pepper Egg Bites',130,170,8,5,470,11,0,3,12,'breakfast'],
['Ham & Swiss Croissant',102,330,16,10,670,31,2,6,14,'breakfast sandwich'],
['Butter Croissant',62,250,14,8,300,26,1,4,5,'bakery'],
['Chocolate Croissant',80,300,18,10,300,34,2,11,5,'bakery'],
['Cheese Danish',80,290,14,9,400,33,1,11,7,'bakery'],
['Cinnamon Pull-Apart',82,300,13,8,350,38,0,13,6,'bakery'],
['Iced Lemon Loaf',115,410,17,8,270,59,1,36,5,'bakery cake'],
['Pumpkin & Pepita Loaf',113,360,14,2.5,460,52,2,31,6,'bakery bread'],
['Banana, Walnut & Pecan Loaf',113,380,20,3,300,46,2,26,6,'bakery bread'],
['Cinnamon Coffee Cake',100,380,15,8,270,57,1,35,4,'bakery'],
['Blueberry Streusel Muffin',105,370,18,4,330,47,1,27,5,'bakery'],
['Petite Vanilla Bean Scone',33,140,6,3,100,20,0,9,2,'bakery'],
['Plain Bagel',100,250,1,0,540,51,2,5,9,'bakery breakfast'],
['Everything Bagel',102,270,2.5,.5,530,52,2,5,10,'bakery breakfast']
];
// Drink: name, search words, then Tall, Grande, Venti as [kcal, fat, saturated fat, sodium mg, carbs, fiber, sugar, protein]
const SB_DRINK = [
['Caffè Latte','hot',[150,6,3.5,135,15,0,14,10],[190,7,4.5,170,19,0,18,13],[250,9,6,220,24,0,23,16]],
['Iced Caffè Latte','',[100,3.5,2,90,10,0,9,6],[130,4.5,2.5,115,13,0,11,8],[180,6,3,160,18,0,15,12]],
['Blonde Vanilla Latte','hot',[200,5,2.5,125,28,0,27,9],[250,6,3.5,150,37,0,35,12],[320,9,4.5,200,46,0,44,15]],
['Caramel Macchiato','hot',[190,6,3.5,120,26,0,25,8],[250,7,4.5,150,35,0,33,10],[310,9,6,190,44,0,42,13]],
['Iced Caramel Macchiato','',[180,5,3.5,110,26,0,24,7],[250,7,4.5,150,37,0,34,10],[350,9,6,200,53,0,49,13]],
['Caffè Mocha','hot chocolate',[290,13,8,120,33,3,27,11],[370,15,10,150,43,4,35,14],[450,18,11,190,54,5,45,18]],
['White Chocolate Mocha','hot',[290,13,9,160,35,0,34,10],[390,17,11,220,47,0,46,13],[480,20,13,280,59,0,58,17]],
['Peppermint Mocha','hot holiday',[350,13,8,115,48,3,42,10],[440,16,10,140,63,4,54,13],[540,18,11,180,78,5,68,17]],
['Pumpkin Spice Latte','hot psl',[300,12,7,180,39,0,38,11],[390,14,9,230,52,0,50,14],[470,16,10,300,65,0,63,18]],
['Cappuccino','hot',[100,4,2.5,90,10,0,9,7],[140,5,3,120,14,0,12,9],[200,8,5,180,20,0,19,13]],
['Flat White','hot',[170,9,5,115,14,0,13,9],[220,11,7,150,18,0,17,12],[290,15,9,200,24,0,22,15]],
['Caffè Americano','hot black',[10,0,0,10,1,0,0,1],[15,0,0,10,2,0,0,1],[15,0,0,15,3,0,0,1]],
['Cold Brew','iced black',[5,0,0,10,0,0,0,0],[5,0,0,15,0,0,0,0],[5,0,0,20,0,0,0,0]],
['Vanilla Sweet Cream Cold Brew','iced',[90,5,3.5,20,9,0,9,1],[110,5,3.5,20,14,0,14,1],[200,11,7,35,23,0,23,2]],
['Iced Brown Sugar Oatmilk Shaken Espresso','oat milk',[100,3.5,0,90,18,1,8,1],[150,4.5,0,150,27,2,15,2],[220,6,.5,210,39,2,22,3]],
['Chai Latte','hot tea',[130,3,2,75,21,0,20,5],[200,4.5,2.5,110,33,0,31,7],[270,6,4,160,44,0,42,10]],
['Iced Chai Latte','tea',[140,2.5,1.5,75,24,0,23,4],[190,3.5,2,100,32,0,31,6],[270,5,3,140,47,0,45,8]],
['Matcha Latte','hot green tea',[170,5,3,115,22,1,21,8],[220,6,4,140,31,1,29,11],[290,8,5,190,41,1,39,14]],
['Iced Matcha Latte','green tea',[120,3.5,2,80,17,1,16,6],[190,5,3,120,27,1,25,9],[240,6,4,150,34,1,33,11]],
['Pink Drink','iced refresher',[110,2,2,60,22,1,19,0],[140,2.5,2.5,85,28,1,25,0],[200,4,3.5,130,40,1,36,1]],
['Strawberry Açaí Refresher','iced',[70,0,0,25,18,1,16,0],[90,0,0,40,23,1,21,0],[130,0,0,55,33,1,30,0]],
['Dragon Drink','iced refresher',[110,2.5,2,60,21,0,19,1],[140,3,2.5,85,27,1,24,1],[200,4.5,3.5,130,39,1,35,1]],
['Caramel Frappuccino','frozen blended',[260,11,7,160,38,0,37,3],[380,16,10,230,55,0,54,4],[470,17,11,310,73,0,72,6]],
['Mocha Frappuccino','frozen blended chocolate',[250,10,6,160,36,1,35,4],[370,15,10,220,54,1,51,5],[470,17,11,300,71,2,67,7]],
['Hot Chocolate','cocoa',[280,12,8,105,32,3,27,10],[370,16,10,160,43,4,37,14],[450,18,12,200,54,5,46,17]],
['Caramel Protein Latte','hot',[250,4.5,3,125,28,0,27,23],[320,6,4,170,38,0,37,27],[380,8,5,210,48,0,46,29]],
['Vanilla Protein Latte','hot',[240,4.5,3,125,26,0,25,23],[310,6,4,160,36,0,34,27],[360,8,5,200,45,0,43,29]],
['Sugar-Free Vanilla Protein Latte','hot',[180,4.5,3,125,12,0,11,23],[230,6,4,160,17,0,15,27],[270,8,5,200,21,0,19,29]],
['Iced Caramel Protein Latte','',[220,3.5,2,100,25,0,24,22],[280,4,2.5,125,33,0,31,29],[400,6,3.5,180,48,0,45,40]],
['Iced Vanilla Protein Latte','',[210,3.5,2,100,23,0,22,22],[270,4,2.5,125,31,0,29,29],[390,6,3.5,180,45,0,42,40]],
['Iced Sugar-Free Vanilla Protein Latte','',[150,3.5,2,95,9,0,7,22],[200,4,2.5,125,12,0,9,29],[280,6,3.5,180,17,0,13,40]]
];
const MENU = [];
{
  const slug = s => s.normalize('NFD').toLowerCase().replace(/[^a-z0-9]+/g, '');
  const nut = ([k, f, sat, na, c, fib, sug, p], g) => { const o = { k, f, sat, na, c, fib, sug, p }; for (const i in o) o[i] = o[i] / g * 100; return o; };
  for (const [name, g, ...v] of SB_FOOD) MENU.push({ id: 'sb-' + slug(name), name, brand: 'Starbucks', kw: 'food ' + v[8], n: nut(v, g), nog: 1, sv: [{ l: /Bites/.test(name) ? '1 order (2 bites)' : '1 item', g }] });
  for (const [name, kw, t, gr, v] of SB_DRINK) [['Grande', '16', gr], ['Tall', '12', t], ['Venti', /Iced|Cold|Pink|Dragon|Refresher|Frapp/.test(name) ? '24' : '20', v]].forEach(([size, oz, d]) =>
    MENU.push({ id: 'sb-' + slug(name + size), name: `${name}, ${size}`, brand: 'Starbucks', kw: 'drink coffee ' + kw, n: nut(d, 100), nog: 1, sv: [{ l: `1 ${size} (${oz} fl oz)`, g: 100 }] }));
}

// Other chains: U.S. numbers collected from each chain's own data by calorieorder.com (Oct 2026), with popular items spot-checked elsewhere.
// name|kcal|protein|carbs|fat|fiber|sugar|saturated fat|sodium mg|search words
const CHAINS = {
"McDonald's": `Big Mac|580|25|45|34|3|7|11|1060|burger
Quarter Pounder with Cheese|520|30|42|26|2|10|12|1140|burger
Double Quarter Pounder with Cheese|740|48|43|42|2|10|20|1360|burger
Quarter Pounder with Cheese Deluxe|630|30|44|37|3|11|14|1210|burger
Bacon Quarter Pounder with Cheese|630|36|43|35|3|10|15|1470|burger
McDouble|390|22|32|20|2|6|9|920|burger
Daily Double|490|22|30|31|2|5|11|810|burger
Cheeseburger|300|15|31|13|2|6|6|720|
Double Cheeseburger|440|25|34|24|2|6|11|1120|
Hamburger|250|12|30|9|1|5|3.5|510|
McChicken|390|14|38|21|1|4|3.5|560|sandwich
McCrispy|470|26|46|20|1|9|5|1140|chicken sandwich
Filet-O-Fish|380|16|38|19|1|4|4|580|sandwich
Chicken McNuggets, 4 piece|170|9|10|10|0|0|1.5|340|
Chicken McNuggets, 6 piece|250|14|15|15||0|2.5|500|
Chicken McNuggets, 10 piece|410|23|26|24|1|0|4|850|
Chicken McNuggets, 20 piece|830|46|51|49|2|0|8|1700|
Small French Fries|230|3|31|11|3|0|1.5|190|
Medium French Fries|320|5|43|15|4|0|2|260|
Large French Fries|480|7|65|23|6|0|3|400|
Snack Wrap, Ranch|400|17|32|23|1|3|6|970|chicken mccrispy
Snack Wrap, Spicy|390|17|32|22|2|2|6|1000|chicken mccrispy
Egg McMuffin|310|17|30|13|2|3|6|770|breakfast sandwich
Sausage McMuffin|400|14|29|26|2|2|10|760|breakfast sandwich
Sausage McMuffin with Egg|480|20|30|31|2|2|12|830|breakfast sandwich
Bacon, Egg & Cheese Biscuit|460|17|39|26|2|3|13|1330|breakfast sandwich
Sausage Biscuit|460|11|37|30|2|2|13|1090|breakfast sandwich
Sausage Biscuit with Egg|530|17|38|35|2|3|15|1190|breakfast sandwich
Bacon, Egg & Cheese McGriddles|430|17|44|21|2|15|9|1230|breakfast sandwich
Sausage McGriddles|430|11|41|24|2|14|9|990|breakfast sandwich
Bacon, Egg & Cheese Bagel|590|25|56|30|2|7|12|1320|breakfast sandwich
Sausage Burrito|310|13|25|17|1|2|7|800|breakfast
Hash Browns|140|2|18|8|2|0|1|310|breakfast
Hotcakes|580|9|101|15|2|45|6|530|breakfast pancakes
Oreo McFlurry|410|10|64|13|1|48|7|210|ice cream
Vanilla Cone|200|5|33|5|0|23|3|80|ice cream
Baked Apple Pie|230|2|33|11|1|14|6|100|
Chocolate Shake, Medium|650|15|107|17|1|85|11|310|
Vanilla Shake, Medium|570|12|97|15|0|62|9|260|
Strawberry Shake, Medium|600|13|99|16|0|74|10|210|`,
"Chick-fil-A": `Chicken Sandwich|420|29|41|16|1|6|3.5|1470|
Deluxe Sandwich with American|490|32|43|21|1|7|6|1710|chicken
Spicy Chicken Sandwich|450|28|44|18|1|6|4|1740|
Spicy Deluxe Sandwich with American|510|31|47|22|2|7|7|1980|chicken
Grilled Chicken Sandwich|390|28|45|11|3|11|2.5|765|
Grilled Chicken Club with American|490|34|45|19|3|12|6|1145|sandwich
Cool Wrap with Avocado Lime Ranch|660|43|32|45|14|5|9|1420|grilled chicken
Nuggets, 8 count|250|27|11|11|0|1|2.5|1210|chicken
Nuggets, 12 count|380|40|16|17|0|1|3.5|1820|chicken
Grilled Nuggets, 8 count|130|25|1|3|0|1|.5|440|chicken
Grilled Nuggets, 12 count|200|38|2|4.5|0|1|1|660|chicken
Chick-n-Strips, 3 count|310|29|16|14|0|2|2.5|870|chicken tenders
Chick-n-Strips, 4 count|410|39|22|19|0|2|3.5|1150|chicken tenders
Waffle Fries, Small|320|4|35|19|4|1|3|190|
Waffle Fries, Medium|420|5|45|24|5|1|4|240|
Waffle Fries, Large|600|7|65|35|7|1|5|340|
Mac & Cheese, Small|270|12|17|17|2|2|10|710|
Mac & Cheese, Medium|450|20|28|29|3|3|16|1190|
Chicken Noodle Soup, Cup|190|11|27|4.5|2|2|1|1290|
Chicken Noodle Soup, Bowl|320|20|42|8|3|3|2|2280|
Fruit Cup, Medium|70|1|16|0|2|12|0|0|
Egg White Grill|300|27|29|8|1|2|4|990|breakfast sandwich
Sausage, Egg & Cheese Biscuit|620|22|38|42|2|4|18|1510|breakfast sandwich
Bacon, Egg & Cheese Muffin|300|16|28|13|1|2|6|780|breakfast sandwich
Chick-fil-A Sauce|140|0|6|13|0|6|2|170|dip
Honey Roasted BBQ Sauce|60|0|3|5|0|2|1|75|dip
Vanilla Milkshake|580|13|82|23|1|80|15|390|shake
Chocolate Milkshake|600|12|93|22|1|90|14|350|shake
Lemonade, Medium|260|0|66|0|0|60|0|0|drink`,
"Taco Bell": `Crunchy Taco|170|7|13|9|3|0|4|310|beef
Soft Taco, Beef|180|9|18|8|3|1|4|500|
Soft Taco, Chicken|160|12|16|5|1|1|2.5|510|
Nacho Cheese Doritos Locos Taco|170|7|13|10|3|.5|4|370|beef
Cheesy Gordita Crunch|480|20|44|26|6|4|10|830|taco
Chalupa Supreme, Beef|350|12|32|20|4|3|5|570|
Chalupa Supreme, Chicken|330|15|30|17|3|3|3.5|580|
Burrito Supreme, Beef|390|16|52|14|8|4|6|1160|
Burrito Supreme, Chicken|370|19|49|11|6|4|5|1170|
Bean Burrito|360|13|54|10|8|3|4.5|1080|
Cheesy Bean & Rice Burrito|400|9|56|16|6|3|3.5|950|
Cheesy Double Beef Burrito|560|20|64|25|7|3|9|1340|
Chicken Quesadilla|490|26|44|23|4|3|11|1240|
Cheese Quesadilla|440|18|43|22|4|3|11|980|
Crunchwrap Supreme|530|15|74|20|6|6|7|1210|beef
Black Bean Crunchwrap Supreme|520|13|78|17|8|6|5|1090|
Mexican Pizza|530|19|51|27|8|3|8|1000|
Stacker|390|17|43|17|4|3|8|1060|beef
Cantina Chicken Bowl|580|26|55|29|11|4|8|1320|
Nachos BellGrande, Chicken|710|20|79|35|12|4|5|1190|
Loaded Beef Nachos|440|12|45|24|9|2|5|910|
Cheesy Fiesta Potatoes|240|3|29|12|3|1|1.5|520|
Pintos N Cheese|170|9|19|6|7|1|3|680|beans
Black Beans & Rice|160|4|25|4.5|5|.5|0|370|
Nacho Fries|350|4|36|21|3|1|2|790|
Cinnamon Twists|170|2|27|6|.5|11|0|150|
Breakfast Crunchwrap, Bacon|660|21|54|40|5|3|13|1370|
Breakfast Quesadilla, Bacon|500|25|42|26|3|3|13|1240|
Cheesy Toasted Breakfast Burrito, Bacon|350|13|38|16|2|3|5|900|`,
"Chipotle": `Chicken|180|32|0|7|0|0|3|310|bowl burrito
Steak|150|21|1|6|1|0|2.5|330|bowl burrito
Carnitas|210|23|0|12|0|0|7|450|pork bowl burrito
Barbacoa|170|24|2|7|1|0|2.5|530|beef bowl burrito
Sofritas|150|8|9|10|3|5|1.5|560|tofu bowl burrito
White Rice|210|4|40|4|1|0|.5|350|bowl burrito
Brown Rice|210|4|36|6|2|0|1|190|bowl burrito
Black Beans|130|8|22|1.5|7|2|0|210|bowl burrito
Pinto Beans|130|8|21|1.5|8|1|0|210|bowl burrito
Fajita Veggies|20|1|5|0|1|2|0|150|bowl burrito
Fresh Tomato Salsa|25|0|4|0|1|1|0|550|bowl burrito mild
Roasted Chili-Corn Salsa|80|3|16|1.5|3|4|0|330|bowl burrito
Tomatillo-Green Chili Salsa|15|0|4|0|0|2|0|260|bowl burrito
Tomatillo-Red Chili Salsa|30|0|4|0|1|0|0|500|bowl burrito hot
Cheese|110|6|1|8|0|0|5|190|bowl burrito
Sour Cream|110|2|2|9|0|2|7|30|bowl burrito
Guacamole|230|2|8|22|6|1|3.5|370|bowl burrito guac
Queso Blanco|120|5|4|9|0|1|6|250|bowl burrito
Romaine Lettuce|5|0|1|0|1|0|0|0|bowl burrito salad
Chipotle-Honey Vinaigrette|220|1|18|16|1|12|2.5|850|bowl salad dressing
Flour Tortilla, Burrito|320|8|50|9|3|0|.5|600|`,
"Subway": `6-inch Steak Philly|510|28|43|25|2|5|9|1320|sandwich sub
6-inch Grilled Chicken|510|31|43|24|3|5|8|830|sandwich sub
6-inch Chicken & Bacon Ranch|580|35|44|29|3|5|10|1230|sandwich sub
6-inch Honey Mustard Chicken|480|30|47|20|3|8|8|1240|sandwich sub
6-inch Sweet Onion Chicken Teriyaki|430|29|55|11|4|20|5|1250|sandwich sub
6-inch B.M.T.|590|26|44|35|2|5|12|1470|italian bmt sandwich sub
6-inch Spicy Italian|660|26|44|43|3|5|15|1660|sandwich sub
6-inch Meatball Marinara|550|26|52|27|4|7|12|1330|sandwich sub
6-inch Oven-Roasted Turkey|470|25|42|22|3|5|7|1120|sandwich sub
6-inch Black Forest Ham|480|25|44|22|2|5|7|1160|sandwich sub
6-inch Roast Beef|490|30|44|22|2|6|7|1100|sandwich sub
6-inch Cold Cut Combo|520|24|43|28|2|5|8|1290|sandwich sub
6-inch Tuna|560|27|42|32|2|4|9|920|sandwich sub
6-inch Veggie Delite|310|16|40|10|4|6|5|580|sandwich sub
6-inch Subway Club|500|31|43|23|4|8|8|1520|sandwich sub
6-inch B.L.T.|480|18|42|26|2|5|7|800|blt bacon sandwich sub
6-inch Buffalo Chicken|460|29|45|19|2|6|7|1650|sandwich sub
6-inch Veggie Patty|470|19|58|19|12|9|6|1100|sandwich sub
Chocolate Chip Cookie|210|2|30|10|.5|18|5|120|
Double Chocolate Cookie|210|2|29|9|1|20|5|125|
Oatmeal Raisin Cookie|200|3|30|8|1|16|4|110|
White Chip Macadamia Nut Cookie|210|2|28|10|.5|17|5|125|
Broccoli Cheddar Soup|200|9|16|13|.5|7|8|960|
Chicken Noodle Soup|70|7|6|3|.5|1|1|1160|`,
"Panda Express": `Orange Chicken|560|19|63|25|1|24|5|1000|
Grilled Teriyaki Chicken|280|38|13|9|0|9|3|610|
Kung Pao Chicken|270|20|16|14|2|7|3|1300|
Black Pepper Chicken|200|15|9|12|1|3|2|1070|
Mushroom Chicken|180|13|12|9|1|5|2|820|
Honey Sesame Chicken Breast|420|16|44|20|2|19|5|540|
String Bean Chicken Breast|210|15|15|10|3|7|2|600|
Sweetfire Chicken Breast|360|15|40|15|2|19|3|370|
Beijing Beef|480|14|46|27|2|21|5|600|
Broccoli Beef|190|17|14|7|2|7|2|600|
Black Pepper Sirloin Steak|200|17|15|8|1|8|2|560|beef
Honey Walnut Shrimp|340|13|28|20|1|6|3|790|
Eggplant Tofu|310|8|23|21|4|15|4|350|
Chow Mein|520|14|89|12|5|11|2|1040|noodles side
Fried Rice|610|15|109|13|3|2|3|810|side
White Steamed Rice|570|11|129|0|0|0|0|0|side
Super Greens, Side|180|8|17|9|8|8|2|660|vegetables
Chicken Egg Roll|200|6|20|10|2|2|2|340|
Cream Cheese Rangoon, 3 pieces|190|5|24|8|2|1|5|180|
Chicken Potstickers, 3 pieces|160|6|20|6|1|2|1.5|250|
Vegetable Spring Rolls, 2 rolls|240|4|24|14|2|0|2|560|
Hot & Sour Soup, Cup|140|9|16|4|1|4|1|1000|`,
"Panera": `Broccoli Cheddar Soup, Cup|280|8|17|20|1|6|13|1010|
Broccoli Cheddar Soup, Bread Bowl|930|29|152|23|6|10|13|2350|
Bistro French Onion Soup, Cup|200|6|22|10|1|11|5|1210|
Homestyle Chicken Noodle Soup, Cup|120|10|14|3|0|2|1|1050|
Hearty Fireside Chili, Cup|270|13|32|10|6|5|5|1150|soup
Mac & Cheese, Cup|490|16|34|32|0|7|16|1150|
Bacon Mac & Cheese, Bowl|1050|36|68|71|0|15|34|2620|
Grilled Cheese, Whole|810|32|74|42|5|16|26|2540|sandwich
Grilled Cheese, Half|400|16|37|21|3|8|13|1270|sandwich
Turkey & Cheddar Sandwich, Whole|840|40|63|47|3|7|12|2110|
Turkey & Cheddar Sandwich, Half|420|20|31|24|2|3|6|1060|
Tuna Salad Sandwich, Whole|590|24|60|29|4|5|4.5|1200|
Tuna Salad Sandwich, Half|300|12|30|14|2|2|2.5|600|
Caesar Salad, Whole|530|14|22|44|4|6|13|1390|
Caesar Salad, Half|270|7|11|22|2|3|6|700|
Greek Salad, Whole|630|8|17|59|5|7|12|1400|
Greek Salad, Half|310|4|9|30|2|4|6|700|
Bacon, Egg & Cheese on Croissant|480|22|33|29|2|7|16|730|breakfast sandwich
Bacon, Egg & Cheese on Ciabatta|470|23|51|20|2|2|9|830|breakfast sandwich
Ham, Egg & Cheese on Ciabatta|460|25|51|17|2|2|8|1000|breakfast sandwich
Sausage, Egg & Cheese on Ciabatta|610|28|51|33|2|2|14|1080|breakfast sandwich
Egg & Cheese on Ciabatta|430|20|51|16|2|2|7|680|breakfast sandwich
Plain Bagel|280|7|59|1|3|8|0|590|breakfast
Everything Bagel|300|8|61|2.5|3|7|.5|720|breakfast
Asiago Cheese Bagel|350|14|55|9|3|5|4|660|breakfast
Blueberry Bagel|290|10|60|1.5|3|11|0|570|breakfast
French Baguette, side|190|6|41|.5|1|1|0|410|bread
Chocolate Chipper Cookie|390|4|52|18|1|31|11|330|
Brownie|520|7|70|24|4|50|8|230|
Chocolate Croissant|410|7|51|20|2|17|13|330|
Cinnamon Roll|580|7|97|18|2|62|10|420|
Blueberry Muffin|530|7|75|22|2|42|5|410|`
};
for (const brand in CHAINS) for (const line of CHAINS[brand].split('\n')) {
  const [name, ...v] = line.split('|'), kw = v.pop(), [k, p, c, f, fib, sug, sat, na] = v.map(x => x === '' ? null : +x);
  MENU.push({ id: 'm-' + (brand + name).toLowerCase().replace(/[^a-z0-9]+/g, ''), name, brand, kw, n: { k, p, c, f, fib, sug, sat, na }, nog: 1, sv: [{ l: brand === 'Chipotle' ? '1 standard scoop' : '1 order', g: 100 }] });
}
