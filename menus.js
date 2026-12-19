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
