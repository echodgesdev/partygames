// Quick Play recipes for holidays and seasons other than Christmas (format in quickplay-recipes.js).

// Trivia rows are [question, right answer, ...wrong answers]; the right answer's position rotates from row to row.
function trivia(rows) {
  return rows.map(([question, right, ...wrong], i) => {
    const at = (i * 7 + 1) % (wrong.length + 1);
    const choices = [...wrong];
    choices.splice(at, 0, right);
    return [question, choices, at];
  });
}

const SEARCH_EASY = [{}, { n: 12 }, { n: 15, d: 1 }];
const SEARCH_MIXED = [{ n: 10 }, { n: 12, d: 1 }, { n: 15 }, { n: 15, d: 1 }];
const SEARCH_BIG = [{ n: 12 }, { n: 12, d: 1 }, { n: 15, d: 1 }];

// ---------- Halloween ----------

const HALLOWEEN_TRIVIA = trivia([
  ['On what date is Halloween?', 'October 31', 'October 13', 'November 1'],
  ["Which large orange fruit is carved into a jack-o'-lantern in the U.S.?", 'Pumpkin', 'Cantaloupe', 'Eggplant'],
  ['How many legs does a spider have?', '8', '6', '10'],
  ['Who wrote the novel Dracula?', 'Bram Stoker', 'Mary Shelley', 'Edgar Allan Poe'],
  ['Who wrote the novel Frankenstein?', 'Mary Shelley', 'Bram Stoker', 'Stephen King'],
  ['Which ancient Celtic festival is Halloween linked to?', 'Samhain', 'Beltane', 'Yule'],
  ['What do bats use to find insects in the dark?', 'Echolocation', 'Heat vision', 'Whiskers'],
  ['Which flying mammal hangs upside down to sleep?', 'Bat', 'Owl', 'Flying squirrel'],
  ['Which wrapped-in-bandages monster comes from ancient Egypt?', 'Mummy', 'Zombie', 'Ghoul'],
  ['Which Massachusetts town is famous for its witch trials?', 'Salem', 'Plymouth', 'Boston'],
  ['In Peanuts, who waits for the Great Pumpkin?', 'Linus', 'Snoopy', 'Lucy'],
  ['Who sang the 1982 album "Thriller"?', 'Michael Jackson', 'Prince', 'Stevie Wonder'],
  ['Who is the Pumpkin King in a famous Tim Burton movie?', 'Jack Skellington', 'Beetlejuice', 'Edward Scissorhands'],
  ['In "Hocus Pocus", the Sanderson sisters are what?', 'Witches', 'Vampires', 'Ghosts'],
  ['Which candy is shaped like a little yellow, orange and white kernel?', 'Candy corn', 'Jelly beans', 'Gummy bears'],
  ['What does a werewolf howl at?', 'The moon', 'The sun', 'The stars'],
  ['How many eyes does a Cyclops have?', '1', '2', '3'],
  ['What kind of dog is Scooby-Doo?', 'Great Dane', 'Labrador', 'Poodle'],
  ['What do witches ride in stories?', 'A broomstick', 'A mop', 'A skateboard'],
  ['Which night bird is known for its hoot and big eyes?', 'Owl', 'Robin', 'Sparrow'],
  ['What is a baby bat called?', 'Pup', 'Chick', 'Kit'],
  ['Who wrote The Legend of Sleepy Hollow?', 'Washington Irving', 'Mark Twain', 'Nathaniel Hawthorne'],
  ['What is the Headless Horseman missing?', 'His head', 'His horse', 'His hat'],
  ['Which day comes right after Halloween?', "All Saints' Day", 'Thanksgiving', 'Labor Day'],
  ['Which animal is linked with witches as a spooky black pet?', 'Cat', 'Dog', 'Goldfish'],
  ['Which color pair says Halloween the most?', 'Orange and black', 'Pink and blue', 'Green and yellow'],
  ['What is a group of witches traditionally called?', 'A coven', 'A flock', 'A pack'],
]);

const HALLOWEEN_WYR = [
  ['Be chased by a friendly ghost', 'Be chased by a silly skeleton'],
  ['Have a pet bat', 'Have a pet black cat'],
  ['Live in a haunted house with nice ghosts', 'Live in a castle with a grumpy dragon'],
  ['Trick-or-treat all night', 'Throw the best costume party ever'],
  ['Only get full-size candy bars', 'Get a giant bag of mixed candy'],
  ['Dress as a pirate every day', 'Dress as a superhero every day'],
  ['Fly on a broomstick', 'Ride a flying carpet'],
  ['Carve the perfect pumpkin', 'Win the costume contest'],
  ['Turn into a bat for a day', 'Turn invisible for a day'],
  ['Eat only candy corn for a week', 'Eat only caramel apples for a week'],
  ['Go through a corn maze at night', 'Go on a haunted hayride at dusk'],
  ['Be a friendly vampire', 'Be a friendly werewolf'],
  ['Have a talking pumpkin', 'Have a talking scarecrow'],
  ['Hear a ghost story by a campfire', 'Watch a spooky movie under a blanket'],
  ['Bob for apples', 'Smash a piñata'],
  ['Meet a real witch', 'Meet a real wizard'],
  ['Wear a mask all day', 'Wear face paint all day'],
  ['Have a spooky house with fog and lights', 'Have a yard full of inflatable monsters'],
  ['Be the scariest costume', 'Be the funniest costume'],
  ['Have a magic cauldron that makes soup', 'Have a magic cauldron that makes candy'],
  ['Spend a night in a haunted mansion', 'Spend a night in a creepy cabin'],
  ['Trick-or-treat in the snow', 'Trick-or-treat in the rain'],
];

const HALLOWEEN_BINGO = [
  'Has dressed up for Halloween this year', 'Has carved a pumpkin', 'Loves candy corn', 'Hates candy corn',
  'Has been to a haunted house', 'Has gone trick-or-treating this year', 'Has a favorite scary movie',
  'Has a black cat', 'Knows a ghost story', 'Has worn a mask', 'Has been to a corn maze', 'Has bobbed for apples',
  'Was a pirate for Halloween once', 'Has a favorite candy bar', 'Can do a spooky laugh', 'Has seen "Hocus Pocus"',
  'Loves caramel apples', 'Has a pumpkin patch nearby', 'Gets scared easily', 'Has decorated their home for Halloween',
  'Went as a princess or a superhero as a kid', 'Is wearing something orange', 'Is wearing something black',
  'Has made their own costume', 'Likes pumpkin spice', 'Has a Halloween birthday', 'Has been to a costume party',
  'Has handed out candy at the door', 'Can name three famous monsters', 'Has told a ghost story at a sleepover',
];

const HALLOWEEN_MIXER = [
  'What was your best Halloween costume ever?',
  'What is your all-time favorite Halloween candy?',
  'What is the scariest movie you have ever seen?',
  'If you could be any monster for a day, which one?',
  'What was your most memorable trick-or-treat night?',
  'Do you believe in ghosts? Why or why not?',
  'What would your witch or wizard name be?',
  'What is the spookiest place you have ever visited?',
  'Which Halloween decoration is your favorite?',
  'What is the funniest costume you have ever seen?',
  'Pumpkin carving: classic face or something fancy?',
  'What was your favorite Halloween movie as a kid?',
  'If you could haunt one place, where would it be?',
  'What is the best trick you ever played on a friend?',
  'Which candy do you trade away first?',
  'What costume would you wear if anything were allowed?',
];

const HALLOWEEN_CATEGORIES = [
  'Monsters', 'Candy', 'Things that are orange', 'Spooky places', 'Costumes', 'Things that are black',
  'Scary movies', 'Things in a haunted house', 'Things with wings', 'Famous witches or wizards',
  'Things in a graveyard', 'Fall foods', 'Things that glow', 'Things you carve', 'Nocturnal animals',
  "Things in a witch's kitchen", 'Spooky sounds', 'Things that are sticky', 'Pumpkin treats',
];

const HALLOWEEN_WHEEL = [
  'Do your best witch cackle', 'Make a scary face', 'Walk like a zombie', 'Tell a spooky joke',
  'Howl like a werewolf', 'Act like a ghost', 'Do a monster mash', 'Share a scary story',
  'Name three horror movies', 'Pick the next song', 'Strike a vampire pose', 'Do your best spooky voice',
  'Share your best costume', 'Pass out candy to a friend', 'Wiggle like a mummy', 'Spin again',
  'Make a bat sound', 'Do a creepy laugh',
];

const HALLOWEEN_CROSSWORD = [
  ['PUMPKIN', 'Orange gourd carved with a face'],
  ['WITCH', 'Pointy-hat spellcaster who flies on a broom'],
  ['GHOST', 'A spooky spirit that says boo'],
  ['SPIDER', 'Eight-legged web spinner'],
  ['VAMPIRE', 'Cape-wearing creature with fangs'],
  ['SKELETON', 'All bones, no skin'],
  ['COSTUME', 'What you dress up in on October 31'],
  ['CANDY', 'What trick-or-treaters collect'],
  ['BROOM', "A witch's ride"],
  ['COBWEB', 'Sticky strands in a dusty corner'],
];

// ---------- Thanksgiving ----------

const THANKS_TRIVIA = trivia([
  ['On which day is Thanksgiving celebrated in the United States?', 'Fourth Thursday of November', 'Last Friday of November', 'First Monday of November'],
  ['Which bird is the traditional Thanksgiving main course?', 'Turkey', 'Goose', 'Duck'],
  ['What was the name of the ship that brought the Pilgrims to America?', 'Mayflower', 'Santa Maria', 'Nina'],
  ['In what year did the Mayflower land at Plymouth?', '1620', '1492', '1776'],
  ['Which sauce is made from tart red berries?', 'Cranberry sauce', 'Apple sauce', 'Tartar sauce'],
  ['Which pie is the most popular Thanksgiving dessert?', 'Pumpkin pie', 'Lemon pie', 'Key lime pie'],
  ['Which President proclaimed a national Thanksgiving in 1863?', 'Abraham Lincoln', 'George Washington', 'Theodore Roosevelt'],
  ['What sound does a male turkey make?', 'Gobble', 'Quack', 'Cluck'],
  ["In which city is the famous Macy's Thanksgiving Day Parade?", 'New York City', 'Chicago', 'Boston'],
  ['Which NFL team has hosted a Thanksgiving game since 1934?', 'Detroit Lions', 'Green Bay Packers', 'Miami Dolphins'],
  ['Which Native American nation shared the first harvest feast with the Pilgrims?', 'Wampanoag', 'Cherokee', 'Navajo'],
  ['In which month does Canada celebrate Thanksgiving?', 'October', 'November', 'December'],
  ['Which orange root vegetable is often baked with marshmallows?', 'Sweet potato', 'Carrot', 'Turnip'],
  ['What happens to one lucky turkey each year at the White House?', 'It is pardoned', 'It is auctioned', 'It gets a medal'],
  ['Which spice gives pumpkin pie much of its flavor?', 'Cinnamon', 'Paprika', 'Mint'],
  ['About how many passengers sailed on the Mayflower?', '102', '52', '202'],
  ['What is a horn-shaped basket of fruit and vegetables called?', 'Cornucopia', 'Piñata', 'Hamper'],
  ['What is the day after Thanksgiving, famous for shopping, called?', 'Black Friday', 'Cyber Monday', 'Green Tuesday'],
  ['What is the main ingredient in turkey stuffing?', 'Bread', 'Rice', 'Pasta'],
  ['Who stars with John Candy in Planes, Trains and Automobiles?', 'Steve Martin', 'Eddie Murphy', 'Bill Murray'],
  ['Corn, beans and which other crop are the "Three Sisters"?', 'Squash', 'Wheat', 'Potatoes'],
  ['Where do cranberries grow?', 'In bogs', 'On trees', 'Underground'],
  ['Which state grows the most cranberries?', 'Wisconsin', 'Texas', 'Nevada'],
  ['Botanically, what is a pumpkin?', 'A fruit', 'A root', 'A leaf'],
  ['What is a baby turkey called?', 'Poult', 'Chick', 'Cub'],
  ['In which colony was the first Thanksgiving feast held?', 'Plymouth', 'Jamestown', 'Roanoke'],
]);

const THANKS_WYR = [
  ['Have Thanksgiving dinner at noon', 'Have Thanksgiving dinner at night'],
  ['Eat only pie for dessert', 'Eat only cake for dessert'],
  ['Be in charge of the turkey', 'Be in charge of the desserts'],
  ['Eat stuffing every day', 'Eat mashed potatoes every day'],
  ['Watch the parade', 'Watch the football game'],
  ['Have leftovers for a week', 'Have a fresh feast every night'],
  ['Carve the turkey', 'Make the gravy'],
  ['Host the dinner at your house', 'Be a guest and bring a dish'],
  ['Have a huge dessert table', 'Have a huge appetizer table'],
  ['Go for a family walk before dinner', 'Take a cozy nap after dinner'],
  ['Eat cranberry sauce from a can', 'Eat cranberry sauce from scratch'],
  ['Have a pet turkey', 'Have a pet pig'],
  ['Play board games after dinner', 'Play touch football after dinner'],
  ['Have one giant turkey leg', 'Have a plate of tiny sliders'],
  ['Eat dinner at a long table with everyone', 'Eat on the couch with a movie'],
  ['Always have extra gravy', 'Always have extra whipped cream'],
  ["Share one thing you're thankful for out loud", 'Write it on a card for the table'],
  ['Wake up early to cook', 'Stay up late to wash dishes'],
  ['Eat pumpkin pie for breakfast', 'Eat turkey sandwiches for breakfast'],
  ['Have a feast with a view of fall leaves', 'Have a feast by a warm fireplace'],
  ['Bake rolls from scratch', 'Bake a pie from scratch'],
  ['Always have the biggest drumstick', 'Always have the first slice of pie'],
];

const THANKS_BINGO = [
  'Is thankful for good friends', 'Has cooked a turkey', 'Loves pumpkin pie', 'Prefers pecan pie',
  'Has watched the parade', 'Has hosted Thanksgiving', 'Loves stuffing', 'Loves cranberry sauce',
  'Has been to a Friendsgiving', 'Has traveled for Thanksgiving', 'Takes a nap after dinner',
  'Watches football on Thanksgiving', 'Has made homemade rolls', 'Has made pie from scratch',
  'Loves leftover turkey sandwiches', 'Has a family recipe everyone loves', 'Has gone shopping on Black Friday',
  'Has set the table for a big crowd', 'Goes around the table saying thanks', 'Has made mashed potatoes',
  'Is wearing something orange or brown', 'Is wearing a cozy sweater', 'Has a birthday in November',
  'Has wished on a turkey wishbone', 'Eats the turkey skin', 'Has helped with the dishes',
  'Has a favorite fall candle scent', 'Has made a hand turkey drawing', 'Has seen the Charlie Brown Thanksgiving special',
];

const THANKS_MIXER = [
  'What is one thing you are thankful for this year?',
  'What is your favorite Thanksgiving dish?',
  'Which side dish could you eat all day?',
  'What is your best Thanksgiving memory?',
  'Who taught you to cook?',
  'What is the funniest thing that ever happened at a holiday dinner?',
  'Pumpkin, apple or pecan: which pie is yours?',
  'What does your family do after dinner?',
  'What is a food tradition you want to keep forever?',
  'If you could invite anyone to the table, who would it be?',
  'What is the best thing about fall?',
  'Who is the best cook you know?',
  'What do you always seem to forget to buy?',
  'What is your go-to leftover creation?',
  'What small thing made you smile this week?',
  'Which football team or movie do you watch on Thanksgiving?',
];

const THANKS_CATEGORIES = [
  'Thanksgiving foods', 'Things in a kitchen', 'Fall colors', 'Pies', 'Things you are thankful for',
  'Types of potatoes', 'Things with feathers', 'Fall activities', 'Vegetables', 'Desserts',
  'Things on a dinner table', 'Things that are brown', 'Fall clothes', 'Fruits', 'Things in a pantry',
  'Songs about food', 'Things that are warm', 'Farm animals', 'Cooking verbs',
];

const THANKS_WHEEL = [
  "Say what you're thankful for", 'Name three side dishes', 'Do your best turkey gobble',
  'Tell a family tradition', 'Pick the dessert', 'Give someone a compliment', 'Tell a funny holiday story',
  'Thank someone at the table', 'Name a fall song', 'Do a happy dance', 'Strike a feast pose',
  'Share a recipe idea', 'Pass the rolls', 'Say a food rhyme', 'Spin again', 'Name your favorite pie',
  'Hum a tune for others',
];

const THANKS_CROSSWORD = [
  ['TURKEY', 'The star of the Thanksgiving table'],
  ['PILGRIM', 'Settler who sailed on the Mayflower'],
  ['CRANBERRY', 'Tart red berry made into sauce'],
  ['GRAVY', 'Savory sauce poured over potatoes'],
  ['STUFFING', 'Bread-based side dish baked with herbs'],
  ['HARVEST', 'The gathering of crops in fall'],
  ['MAYFLOWER', 'Ship that crossed the Atlantic in 1620'],
  ['FEAST', 'A big, joyful meal'],
  ['GRATITUDE', 'Feeling of being thankful'],
  ['CORNUCOPIA', 'Horn of plenty'],
];

// ---------- Valentine's ----------

const LOVE_TRIVIA = trivia([
  ["On what date is Valentine's Day?", 'February 14', 'January 14', 'March 14'],
  ['Which Roman god of love shoots arrows?', 'Cupid', 'Mars', 'Jupiter'],
  ['Which flower is the classic symbol of romance?', 'Rose', 'Daisy', 'Sunflower'],
  ['What are small heart candies stamped with short messages called?', 'Conversation hearts', 'Jelly beans', 'Gumdrops'],
  ['Which planet is named after the Roman goddess of love?', 'Venus', 'Mars', 'Mercury'],
  ['What does XOXO stand for?', 'Hugs and kisses', 'Yes and no', 'Cheers'],
  ['In which Italian city is Romeo and Juliet set?', 'Verona', 'Rome', 'Milan'],
  ['Chocolate comes from the beans of which plant?', 'Cacao', 'Coffee', 'Vanilla'],
  ['Who wrote the song I Will Always Love You?', 'Dolly Parton', 'Whitney Houston', 'Celine Dion'],
  ['In Titanic, which character falls in love with Jack?', 'Rose', 'Cal', 'Ruth'],
  ['How many chambers does the human heart have?', '4', '2', '6'],
  ['Which city is called the City of Love?', 'Paris', 'London', 'Rome'],
  ['Which graceful bird is a symbol of lasting love?', 'Swan', 'Crow', 'Pigeon'],
  ['Which gem is traditional for engagement rings?', 'Diamond', 'Ruby', 'Pearl'],
  ["Who sang \"Can't Help Falling in Love\"?", 'Elvis Presley', 'Frank Sinatra', 'Johnny Cash'],
  ['What small, colorful parrots are a symbol of devotion?', 'Lovebirds', 'Macaws', 'Cockatoos'],
  ['Which French word means love?', 'Amour', 'Bonjour', 'Merci'],
  ['Which language says "ti amo"?', 'Italian', 'Spanish', 'German'],
  ['How many roses are in a dozen?', '12', '10', '24'],
  ['What does Cupid carry?', 'A bow and arrows', 'A sword', 'A trumpet'],
  ['Which playwright wrote Romeo and Juliet?', 'William Shakespeare', 'Charles Dickens', 'Jane Austen'],
  ['Which band sang All You Need Is Love?', 'The Beatles', 'The Rolling Stones', 'Queen'],
  ['Which Disney movie features the song A Whole New World?', 'Aladdin', 'Frozen', 'Moana'],
  ['Which sea animal has three hearts?', 'Octopus', 'Dolphin', 'Seahorse'],
  ["Which color is most linked with Valentine's Day?", 'Red', 'Green', 'Yellow'],
  ["In \"Beauty and the Beast\", who is the Beast's love?", 'Belle', 'Cinderella', 'Aurora'],
]);

const LOVE_WYR = [
  ['Get a big bouquet of flowers', 'Get a giant box of chocolates'],
  ['Have a candlelit dinner', 'Have a picnic in the park'],
  ['Write a love poem', 'Sing a love song'],
  ['Get a handwritten letter', 'Get a surprise gift'],
  ['Watch a romantic comedy', 'Watch an action movie'],
  ['Be Cupid for a day', "Be a Valentine's card designer for a day"],
  ['Dance all night', 'Have dessert all night'],
  ['Receive a heart-shaped balloon', 'Receive a heart-shaped pizza'],
  ['Bake cookies together', 'Make homemade cards together'],
  ['Take a trip to Paris', 'Take a trip to Venice'],
  ['Have a pink-and-red party', 'Have a gold-and-white party'],
  ['Eat chocolate-covered strawberries', 'Eat chocolate-covered pretzels'],
  ["Have a Valentine's party with friends", "Have a Valentine's movie night at home"],
  ['Get a teddy bear as big as you', 'Get a year of free ice cream'],
  ['Slow dance in the kitchen', 'Sing a love song at karaoke'],
  ['Send a card in the mail', 'Send a message in a bottle'],
  ['Open a mystery box of candy', 'Open a mystery box of flowers'],
  ["Only eat sweet food on Valentine's Day", "Only eat salty food on Valentine's Day"],
  ['Have a sunset walk on the beach', 'Have a sunrise hike on a mountain'],
  ['Share a milkshake with two straws', 'Share a giant cookie'],
  ["Make the world's biggest card", "Bake the world's biggest heart cookie"],
  ['Have a love song written about you', 'Have a movie scene made about you'],
];

const LOVE_BINGO = [
  'Has sent a Valentine card', 'Loves chocolate', 'Has given someone flowers', 'Has a favorite love song',
  'Loves a good romantic comedy', 'Has baked something for someone', 'Has a crush on a celebrity', 'Is wearing red or pink',
  'Has made a homemade card', 'Has danced in the kitchen', 'Loves heart-shaped candy', 'Has been to Paris',
  'Has a favorite love story', 'Has written a poem', 'Believes in love at first sight', 'Has a lucky charm',
  'Has a pet they adore', 'Has been on a picnic', 'Hates conversation hearts', 'Has received a teddy bear',
  'Has tried a heart-shaped pizza', 'Has a favorite flower', 'Has sung karaoke to a love song', "Has a Valentine's Day birthday",
  'Has gone ice skating', 'Prefers dark chocolate', 'Prefers milk chocolate', 'Has a favorite fairy tale couple',
  'Has planned a surprise for a friend', 'Gives the best hugs',
];

const LOVE_MIXER = [
  'What is your favorite love song?',
  'What is the sweetest thing someone has done for you?',
  'What is your all-time favorite romantic movie?',
  'Which dessert is the most romantic?',
  'If you could plan a dream date, what would it be?',
  'What is the best compliment you have ever received?',
  'What makes you feel loved?',
  'Which fairy tale couple is your favorite?',
  'Who is the most romantic person you know?',
  'What is the best gift you have ever given?',
  'Chocolate or flowers?',
  'What was your first concert or first dance?',
  'What is something you love about your friends?',
  'What is your favorite way to say thank you?',
  'If you could write a letter to your younger self, what would it say?',
  'What is your favorite candy at this time of year?',
];

const LOVE_CATEGORIES = [
  'Love songs', 'Things that are red', 'Things that are pink', 'Sweets', 'Flowers', 'Romantic movies',
  'Things shaped like hearts', 'Chocolate treats', 'Words for love', 'Famous couples', 'Things in a bouquet',
  'Things you give as gifts', 'Cards you send', 'Things with hearts', 'Romantic cities', 'Pet names',
  'Things that sparkle', 'Dessert flavors',
];

const LOVE_WHEEL = [
  'Give someone a compliment', 'Share your best love song', 'Do your best Cupid pose', 'Hug a friend',
  'Name a famous couple', 'Tell a sweet memory', 'Pick the next song', 'Blow a kiss to the room',
  'Sing a line of a love song', 'Share your favorite candy', 'Strike a romantic pose', 'Do a slow dance with a friend',
  'Tell a love joke', 'Name three flowers', 'Spin again', 'Thank the host',
];

const LOVE_CROSSWORD = [
  ['CUPID', 'Winged archer of love'],
  ['ROSE', 'Red flower of romance'],
  ['CHOCOLATE', 'Sweet treat in a heart-shaped box'],
  ['HEART', 'Symbol drawn with two curves and a point'],
  ['ROMANCE', 'Love story genre'],
  ['SWEETHEART', 'Term of endearment'],
  ['VALENTINE', 'A card or the person you send it to'],
  ['BOUQUET', 'Bunch of flowers'],
  ['KISS', 'Smooch'],
  ['CANDLELIGHT', 'Soft glow at a romantic dinner'],
];

// ---------- St. Patrick's Day ----------

const PADDY_TRIVIA = trivia([
  ["What color is most linked with St. Patrick's Day?", 'Green', 'Blue', 'Purple'],
  ["On what date is St. Patrick's Day?", 'March 17', 'March 7', 'April 17'],
  ['In which country did St. Patrick spread Christianity?', 'Ireland', 'Scotland', 'Wales'],
  ['What is the capital of Ireland?', 'Dublin', 'Cork', 'Galway'],
  ["Which three-leaf plant is Ireland's symbol?", 'Shamrock', 'Fern', 'Ivy'],
  ['Which U.S. city dyes its river green each year?', 'Chicago', 'Seattle', 'Miami'],
  ['What do leprechauns hide at the end of a rainbow?', 'A pot of gold', 'A crown', 'A map'],
  ['What is the other main language of Ireland besides English?', 'Irish', 'Welsh', 'Latin'],
  ['According to legend, St. Patrick chased what out of Ireland?', 'Snakes', 'Wolves', 'Dragons'],
  ["Which musical instrument is Ireland's national symbol?", 'Harp', 'Banjo', 'Drum'],
  ['How many leaves does a typical shamrock have?', '3', '4', '5'],
  ['What does "Erin go bragh" mean?', 'Ireland forever', 'Good luck', 'Cheers'],
  ['Kissing the Blarney Stone is said to give you what?', 'The gift of gab', 'Strength', 'Good eyesight'],
  ["What is Ireland's nickname?", 'The Emerald Isle', 'The Silver Land', 'The Ruby Coast'],
  ['Which three colors are on the Irish flag?', 'Green, white and orange', 'Green, white and blue', 'Red, white and green'],
  ['Which vegetable is most linked with Irish history?', 'Potato', 'Carrot', 'Pumpkin'],
  ['Which plant is said to bring luck when it has four leaves?', 'Clover', 'Mint', 'Basil'],
  ['The Cliffs of Moher are in which country?', 'Ireland', 'Spain', 'Norway'],
  ['Which Irish band sang "One" and "Beautiful Day"?', 'U2', 'ABBA', 'Coldplay'],
  ["What happens if you forget to wear green on St. Patrick's Day?", 'You may get pinched', 'You get a gift', 'You win a prize'],
  ["In which month is St. Patrick's Day?", 'March', 'February', 'May'],
  ['Which type of bread is a famous Irish baked good?', 'Soda bread', 'Rye bread', 'Naan'],
  ['What kind of creature is a leprechaun?', 'A fairy', 'A dwarf', 'A mermaid'],
  ['How many provinces does Ireland have?', '4', '2', '6'],
  ['Which ocean is to the west of Ireland?', 'Atlantic', 'Pacific', 'Indian'],
  ['Which dance show made Irish step dancing famous around the world?', 'Riverdance', 'Swan Lake', 'Stomp'],
  ["Which dish is a St. Patrick's Day favorite in the U.S.?", 'Corned beef and cabbage', 'Spaghetti', 'Tacos'],
]);

const PADDY_WYR = [
  ['Find a four-leaf clover', 'Find a pot of gold'],
  ['Have a pet leprechaun', 'Have a pet rainbow'],
  ['Wear green every day', 'Wear gold every day'],
  ['Visit Ireland', 'Visit Scotland'],
  ['Eat only potatoes for a week', 'Eat only soda bread for a week'],
  ["Watch a St. Patrick's Day parade", "March in a St. Patrick's Day parade"],
  ['Learn to Irish dance', 'Learn to play the harp'],
  ['Have a rainbow in your backyard', 'Have a shamrock garden'],
  ['Be the luckiest person alive', 'Be the happiest person alive'],
  ['Eat a green cupcake', 'Drink a green milkshake'],
  ['Meet a leprechaun', 'Meet a dragon'],
  ['Kiss the Blarney Stone', 'Climb the Cliffs of Moher'],
  ['Hear an Irish folk band', 'Hear an Irish choir'],
  ['Dye your hair green for a day', 'Dye your shoes green for a day'],
  ['Have a green party', 'Have a gold party'],
  ['Always find a lucky penny', 'Always find a lucky clover'],
  ['Eat shamrock cookies', 'Eat rainbow cupcakes'],
  ['Ride a unicorn over a rainbow', 'Ride a magic carpet over a rainbow'],
  ['Have a hat that grants wishes', 'Have shoes that make you dance perfectly'],
  ['Spend a day in the Irish countryside', 'Spend a day in a big city on parade day'],
];

const PADDY_BINGO = [
  'Is wearing green', 'Has Irish ancestry', 'Has been to Ireland', 'Has found a four-leaf clover',
  "Has seen a St. Patrick's Day parade", 'Likes corned beef and cabbage', 'Has tried soda bread',
  'Has a lucky charm', 'Has watched Riverdance', 'Can name three Irish things', 'Has dyed something green',
  'Knows a leprechaun story', 'Loves a good rainbow', 'Has a lucky number', 'Has been pinched for not wearing green',
  'Has a shamrock decoration', 'Likes mint chocolate', 'Has a pet with a green collar', 'Knows an Irish blessing',
  'Has eaten a potato dish this week', 'Has a green car', 'Has been to Chicago', 'Has lucky socks', 'Loves a good adventure',
  'Wears a lucky hat', 'Has a red-haired friend', "Has made a St. Patrick's Day craft", 'Has Irish dance moves',
  'Has a favorite green snack', 'Believes in luck',
];

const PADDY_MIXER = [
  'What do you do to feel lucky?',
  'What is your favorite thing that is green?',
  'If you found a pot of gold, what would you buy?',
  'Do you have a lucky charm or ritual?',
  'What is your favorite Irish tune or dance?',
  'What is the luckiest thing that ever happened to you?',
  'If you could visit Ireland, what would you see first?',
  'What would your leprechaun name be?',
  'What is your favorite way to celebrate with friends?',
  'Have you ever found a four-leaf clover?',
  'What is your favorite potato dish?',
  'What do you wish for the most?',
  'What is your favorite rainbow memory?',
  'What is a good luck tradition in your family?',
  'What is the best green food you can think of?',
  'Which shade of green is the best?',
];

const PADDY_CATEGORIES = [
  'Things that are green', 'Irish names', 'Lucky things', 'Things in a rainbow', 'Foods made with potatoes',
  'Things that are gold', 'Types of dances', 'Fairy tale creatures', "Things you wear on St. Patrick's Day",
  'Green vegetables', 'Musical instruments', 'Things in a garden', 'Words with double letters',
  'Things in a parade', 'Countries in Europe', 'Things with coins', 'Mint treats', 'Things that sparkle',
];

const PADDY_WHEEL = [
  'Tell an Irish joke', 'Do a little jig', 'Share a lucky story', 'Name three green things',
  'Say a rainbow wish', 'Do your best Irish accent', 'Strike a leprechaun pose', 'Name a lucky number',
  'Pass the gold coins', 'Hum a tune', 'Do a happy dance', 'Name a famous Irish place', 'Spin again',
  'Give a toast with juice', 'Share a green fact', 'Share a wish',
];

const PADDY_CROSSWORD = [
  ['SHAMROCK', 'Three-leaf symbol of Ireland'],
  ['LEPRECHAUN', 'Little Irish fairy with a pot of gold'],
  ['IRELAND', 'The Emerald Isle'],
  ['CLOVER', 'Plant that is lucky with four leaves'],
  ['RAINBOW', 'Seven colors after a storm'],
  ['GOLD', 'Shiny metal in a pot'],
  ['EMERALD', 'Green gem'],
  ['PARADE', 'Marching bands and floats'],
  ['DUBLIN', 'Capital of Ireland'],
  ['LUCK', 'Good fortune'],
];

// ---------- Spring Fling / Easter Brunch ----------

const SPRING_TRIVIA = trivia([
  ['Which animal delivers Easter baskets in stories?', 'The Easter Bunny', 'The Groundhog', 'The Easter Fox'],
  ['Which season follows winter?', 'Spring', 'Summer', 'Fall'],
  ['Which yellow trumpet-shaped flower blooms in early spring?', 'Daffodil', 'Sunflower', 'Marigold'],
  ['What does a caterpillar turn into?', 'A butterfly or moth', 'A beetle', 'A bee'],
  ['Which bird is famous for its blue eggs and red breast?', 'Robin', 'Crow', 'Pigeon'],
  ['In which month does spring begin in the Northern Hemisphere?', 'March', 'January', 'May'],
  ['On the equinox, what is nearly equal?', 'Day and night', 'Rain and snow', 'Heat and cold'],
  ['Which country is famous for its tulip fields?', 'Netherlands', 'Brazil', 'Egypt'],
  ['Which candy is a classic in an Easter basket?', 'Jelly beans', 'Candy canes', 'Peppermints'],
  ['Where is the annual Easter Egg Roll held in Washington, D.C.?', 'The White House lawn', 'The Capitol steps', 'The National Mall pond'],
  ['Which white flower is a famous symbol of Easter?', 'Lily', 'Poppy', 'Orchid'],
  ['What do bees collect from flowers?', 'Nectar', 'Syrup', 'Water'],
  ['April showers bring what?', 'May flowers', 'June bugs', 'July heat'],
  ['What is a baby frog called?', 'Tadpole', 'Cub', 'Joey'],
  ['Which meat is a popular Easter dinner?', 'Ham', 'Duck', 'Hot dog'],
  ['What sauce tops eggs Benedict?', 'Hollandaise', 'Ketchup', 'Mustard'],
  ['Which French pastry is crescent-shaped?', 'Croissant', 'Eclair', 'Macaron'],
  ['In which city do cherry blossoms around the Tidal Basin draw crowds each spring?', 'Washington, D.C.', 'Denver', 'Dallas'],
  ['Which bird is a symbol of peace?', 'Dove', 'Hawk', 'Eagle'],
  ['Who is the leader of a honeybee hive?', 'The queen', 'The king', 'The captain'],
  ['What do we change when we "spring forward"?', 'Clocks', 'Calendars', 'Shoes'],
  ['Which orange vegetable do rabbits famously love?', 'Carrot', 'Pumpkin', 'Squash'],
  ['Easter always falls in which months?', 'March or April', 'May or June', 'January or February'],
  ['What is a baby sheep called?', 'Lamb', 'Calf', 'Kid'],
  ['How many days are in April?', '30', '31', '28'],
  ['Which tool is used to water a garden by hand?', 'Watering can', 'Wheelbarrow', 'Rake'],
]);

const SPRING_WYR = [
  ['Hunt for Easter eggs', 'Hunt for four-leaf clovers'],
  ['Have a brunch buffet', 'Have a garden picnic'],
  ['Plant a vegetable garden', 'Plant a flower garden'],
  ['Eat chocolate bunnies', 'Eat jelly beans'],
  ['Wear a flower crown', 'Wear a pastel suit'],
  ['Have pancakes for brunch', 'Have waffles for brunch'],
  ['Fly a kite', 'Have a picnic'],
  ['Visit a tulip field', 'Visit a cherry blossom grove'],
  ['Be a butterfly for a day', 'Be a bunny for a day'],
  ['Paint Easter eggs', 'Decorate Easter cookies'],
  ['Walk in the spring rain', 'Walk in the spring sunshine'],
  ['Eat eggs Benedict', 'Eat a big stack of French toast'],
  ['Spend all day in a hammock', 'Spend all day on a bike ride'],
  ['Have a petting zoo at your party', 'Have a bouncy house at your party'],
  ['Live in a cottage covered in flowers', 'Live in a treehouse covered in vines'],
  ['Always have spring weather', 'Always have fall weather'],
  ['Open a basket of treats', 'Open a basket of surprises'],
  ['Have a pet chick', 'Have a pet lamb'],
  ['Have brunch outside', 'Have brunch indoors'],
  ['Collect the most eggs in a hunt', 'Find the golden egg'],
  ['Have flowers that never wilt', 'Have a garden that grows overnight'],
];

const SPRING_BINGO = [
  'Has painted Easter eggs', 'Has found a golden egg', 'Loves brunch', 'Has a garden', 'Has planted flowers this year',
  'Loves jelly beans', 'Has chased a butterfly', 'Has worn a bunny costume', 'Has seen a baby animal this spring',
  'Is wearing a pastel color', 'Has been to a tulip festival', 'Has flown a kite', 'Has made a flower crown',
  'Has been on an Easter egg hunt', 'Loves lemonade', 'Has a spring birthday', 'Has picked flowers',
  'Has a favorite spring flower', 'Has been to a farmers market', 'Has gone on a spring hike',
  'Has had a picnic in the park', 'Has an allergy to pollen', 'Has made a bird feeder', 'Has seen a rainbow after rain',
  'Has jumped in a puddle', 'Has baked something for brunch', 'Likes sparkling juice with brunch', 'Has taken a spring photo',
  'Has a spring cleaning habit', 'Has a favorite brunch spot',
];

const SPRING_MIXER = [
  'What is your favorite thing about spring?',
  'What is your favorite brunch dish?',
  'Which spring flower do you like best?',
  'What is your best Easter or spring memory?',
  'What is the best Easter candy?',
  'If you could spend a spring day anywhere, where would it be?',
  'What outdoor activity are you most excited for?',
  'What is the best thing you have ever grown in a garden?',
  'Which baby animal is the cutest?',
  'What is your favorite way to start a weekend morning?',
  'Which pastel color suits you best?',
  'What are you looking forward to this season?',
  'Which fruit says spring to you?',
  'What is your favorite picnic food?',
  'Do you have a spring cleaning routine?',
  'What is the best kite or toy you ever had?',
];

const SPRING_CATEGORIES = [
  'Spring flowers', 'Baby animals', 'Brunch foods', 'Things that are yellow', 'Pastel colors', 'Things in a garden',
  'Things that hop', 'Candy', 'Things in a basket', 'Birds', 'Things that bloom', 'Egg dishes', 'Fruits',
  'Rain words', 'Outdoor games', 'Things with wings', 'Breakfast drinks',
];

const SPRING_WHEEL = [
  'Hop like a bunny', 'Name three spring flowers', 'Name a favorite brunch food', 'Do a happy dance',
  'Tell a spring joke', 'Spot something pastel', 'Do your best bird call', 'Pick the next song',
  "Compliment someone's outfit", 'Strike a butterfly pose', 'Share a spring wish', 'Name a baby animal',
  'Spin again', 'Walk like a duck', 'Tell about your garden', 'Share a fun fact',
];

const SPRING_CROSSWORD = [
  ['EASTER', 'Holiday of baskets and eggs'],
  ['BUNNY', 'Hopping basket delivery animal'],
  ['TULIP', 'Cup-shaped flower from the Netherlands'],
  ['BLOSSOM', 'Flower on a tree branch'],
  ['BASKET', 'Where Easter treats go'],
  ['BUTTERFLY', 'Winged insect that starts as a caterpillar'],
  ['GARDEN', 'Where you grow flowers and vegetables'],
  ['SUNSHINE', 'Warm light from the sky'],
  ['BRUNCH', 'Late-morning meal'],
  ['PUDDLE', 'Spring rain leaves one on the ground'],
];

// ---------- Fourth of July ----------

const JULY_TRIVIA = trivia([
  ['In what year was the Declaration of Independence adopted?', '1776', '1789', '1812'],
  ['On what date is Independence Day?', 'July 4', 'June 14', 'July 14'],
  ['Who was the main writer of the Declaration of Independence?', 'Thomas Jefferson', 'George Washington', 'Benjamin Franklin'],
  ['How many stars are on the U.S. flag?', '50', '48', '52'],
  ['How many stripes are on the U.S. flag?', '13', '10', '50'],
  ['How many original colonies were there?', '13', '12', '15'],
  ['Who was the first President of the United States?', 'George Washington', 'John Adams', 'Thomas Jefferson'],
  ['Which country gave the Statue of Liberty to the United States?', 'France', 'England', 'Spain'],
  ['Which bird is the national bird of the United States?', 'Bald eagle', 'Turkey', 'Hawk'],
  ['In which city is the Liberty Bell?', 'Philadelphia', 'Boston', 'New York City'],
  ['Which state is home to Mount Rushmore?', 'South Dakota', 'Montana', 'Wyoming'],
  ['What is a nickname for the U.S. flag?', 'Old Glory', 'Big Blue', 'Liberty Banner'],
  ['What is the name of the U.S. national anthem?', 'The Star-Spangled Banner', 'America the Beautiful', 'Yankee Doodle'],
  ['Who wrote the words to the national anthem?', 'Francis Scott Key', 'Samuel Adams', 'Paul Revere'],
  ['What is the capital of the United States?', 'Washington, D.C.', 'New York City', 'Philadelphia'],
  ['Which country invented fireworks?', 'China', 'Italy', 'Egypt'],
  ["Which food is the focus of Nathan's famous July 4 eating contest?", 'Hot dogs', 'Pies', 'Corn on the cob'],
  ['Which British king ruled the colonies in 1776?', 'King George III', 'King Henry VIII', 'King Charles II'],
  ['Which state was the 50th to join the United States?', 'Hawaii', 'Alaska', 'Florida'],
  ['Which document begins with "We the People"?', 'The Constitution', 'The Declaration of Independence', 'The Bill of Rights'],
  ['In which city did the Boston Tea Party happen?', 'Boston', 'Philadelphia', 'New York City'],
  ['Which tall monument in Washington, D.C. honors the first president?', 'Washington Monument', 'Lincoln Memorial', 'Eiffel Tower'],
  ['In Yankee Doodle, what does he ride into town on?', 'A pony', 'A horse cart', 'A bicycle'],
  ['Which president died on July 4, 1826?', 'Thomas Jefferson', 'George Washington', 'Abraham Lincoln'],
  ['Which pie completes the saying "as American as … pie"?', 'Apple pie', 'Cherry pie', 'Pumpkin pie'],
  ['Whose face is on the U.S. five-dollar bill?', 'Abraham Lincoln', 'Thomas Jefferson', 'Ulysses Grant'],
  ['Which ocean is on the East Coast of the U.S.?', 'Atlantic', 'Pacific', 'Arctic'],
]);

const JULY_WYR = [
  ['Watch a big fireworks show', 'Light sparklers with friends'],
  ['Eat a hot dog', 'Eat a cheeseburger'],
  ['Go to a parade', 'Go to a baseball game'],
  ['Have a watermelon-eating contest', 'Have a corn-on-the-cob-eating contest'],
  ['Spend the day at the lake', 'Spend the day at the pool'],
  ['Wear a flag T-shirt', 'Wear red, white and blue sunglasses'],
  ['Eat apple pie', 'Eat cherry pie'],
  ['Have a water balloon fight', 'Have a squirt gun battle'],
  ['Watch fireworks from a rooftop', 'Watch fireworks from a boat'],
  ['Cook on the grill', "Be the grill master's helper"],
  ['Have ice cream for breakfast', 'Have ice cream for dinner'],
  ['Play lawn games all afternoon', 'Play board games all afternoon'],
  ['Have a bouncy house at your cookout', 'Have a giant slide at your cookout'],
  ['Be a patriotic parade float', 'Be a marching band drummer'],
  ['Have a potluck cookout', 'Have a catered cookout'],
  ['Have a campfire after the fireworks', 'Have a late-night swim'],
  ['Eat red, white and blue desserts', 'Eat nothing but BBQ'],
  ['Go to a small-town parade', 'Go to a big-city fireworks show'],
  ['Wave a flag in the parade', 'Ride on a parade float'],
  ['Be a firework designer', 'Be a barbecue champion'],
];

const JULY_BINGO = [
  'Has watched fireworks this year', 'Has lit a sparkler', 'Is wearing red, white or blue', 'Loves hot dogs',
  'Loves burgers', 'Has been to a parade', 'Has a flag at home', 'Has a July birthday', 'Has made a patriotic dessert',
  'Has been in a three-legged race', 'Has played cornhole', 'Likes watermelon', 'Has been swimming this week',
  'Has played a water balloon game', 'Has sung the national anthem', 'Has a favorite fireworks color',
  'Has been to a baseball game', 'Has visited a national park', 'Has been to Washington, D.C.',
  'Has seen the Statue of Liberty', 'Has a favorite BBQ sauce', 'Has grilled something', 'Is wearing sunglasses',
  'Has made homemade ice cream', 'Has sunscreen with them', 'Has been camping in the summer',
  'Has a favorite patriotic song', 'Has waved a flag', 'Has picked a perfect watermelon', 'Has a favorite lawn game',
];

const JULY_MIXER = [
  'What is your favorite Fourth of July memory?',
  'What food must be at every cookout?',
  'What is your favorite firework color?',
  'What is your favorite summer game?',
  'What is the best dessert for a hot day?',
  'If you could light up the sky with any show, what would it be?',
  'Where were you for your most memorable fireworks?',
  'What is your favorite patriotic song?',
  'Burgers or hot dogs?',
  'What is the best thing about summer?',
  'What cookout dish do you always bring?',
  'What is your favorite way to cool off?',
  'What is the funniest thing that ever happened at a cookout?',
  'What is the best parade float you ever saw?',
  'Which lawn game are you best at?',
  'What do you love most about your hometown?',
];

const JULY_CATEGORIES = [
  'Cookout foods', 'Things that are red', 'Things that are blue', 'Things that are white', 'Fireworks words',
  'Patriotic songs', 'Famous Americans', 'U.S. states', 'Summer sports', 'Things at a parade', 'Desserts',
  'Grilled foods', 'Things in a cooler', 'Lawn games', 'Things that explode', 'Things in the sky',
  'U.S. cities', 'Things you wear to the beach',
];

const JULY_WHEEL = [
  'Name three states', 'Sing a line of the anthem', 'Do your best firework sound', 'Strike a statue pose',
  'Cheer for red, white and blue', 'Name a famous president', 'Share a summer wish',
  'Pick the next song', 'Do a happy dance', 'Tell a quick joke', 'Name a grilled food', 'Do a parade wave',
  'Spin again', 'High five a neighbor', 'Name a cookout dessert', 'Describe your perfect picnic',
];

const JULY_CROSSWORD = [
  ['FIREWORKS', 'Sparkly booms in the night sky'],
  ['PARADE', 'Floats and marching bands on Main Street'],
  ['FLAG', 'Stars and stripes'],
  ['EAGLE', 'Bald bird on the great seal'],
  ['PICNIC', 'Meal on a blanket outdoors'],
  ['SPARKLER', 'Handheld firework that glitters'],
  ['LIBERTY', 'Freedom, or the lady in New York Harbor'],
  ['BARBECUE', 'Smoky cookout food'],
  ['PATRIOT', 'Person who loves their country'],
  ['INDEPENDENCE', 'Freedom from outside rule'],
];

// ---------- Summer Splash ----------

const SUMMER_TRIVIA = trivia([
  ['Which is the largest ocean?', 'Pacific', 'Atlantic', 'Indian'],
  ['The longest day of the year in the Northern Hemisphere is in which month?', 'June', 'August', 'May'],
  ['Which animal walks sideways on the beach?', 'Crab', 'Turtle', 'Seagull'],
  ['What do you put on to protect your skin from the sun?', 'Sunscreen', 'Lotion', 'Lip balm'],
  ['Which sea creature has eight arms?', 'Octopus', 'Starfish', 'Jellyfish'],
  ['Which is the biggest fish in the ocean?', 'Whale shark', 'Great white shark', 'Swordfish'],
  ['Which summer fruit is about 92 percent water?', 'Watermelon', 'Banana', 'Apple'],
  ['How often are the Summer Olympics held?', 'Every 4 years', 'Every 2 years', 'Every year'],
  ['Surfing was first practiced by people of which region?', 'Polynesia', 'Scandinavia', 'Siberia'],
  ["Which is the world's largest island?", 'Greenland', 'Australia', 'Madagascar'],
  ['Which instrument is closely tied to Hawaii?', 'Ukulele', 'Banjo', 'Trumpet'],
  ['Which Hawaiian dance tells stories with hand movements?', 'Hula', 'Tango', 'Waltz'],
  ['Which trees drop coconuts?', 'Palm trees', 'Pine trees', 'Oak trees'],
  ['What is a group of fish called?', 'School', 'Herd', 'Flock'],
  ['Which 1975 movie features a giant shark?', 'Jaws', 'Splash', 'Free Willy'],
  ['Which Disney princess is a mermaid?', 'Ariel', 'Belle', 'Mulan'],
  ['What kind of fish is Nemo?', 'Clownfish', 'Angelfish', 'Goldfish'],
  ['The Great Barrier Reef is off the coast of which country?', 'Australia', 'Brazil', 'Japan'],
  ['Which frozen treat is served on a stick?', 'Popsicle', 'Milkshake', 'Sundae'],
  ['Which beach game uses a net and a ball?', 'Volleyball', 'Hockey', 'Bowling'],
  ['What is the largest animal in the ocean?', 'Blue whale', 'Giant squid', 'Orca'],
  ['What does SPF stand for?', 'Sun Protection Factor', 'Super Pool Fun', 'Skin Pretty Finish'],
  ['Why is summer warmer in the Northern Hemisphere?', 'It tilts toward the sun', 'It is closer to the sun', 'It spins faster'],
  ['What is another name for a sea star?', 'Starfish', 'Sand dollar', 'Sea urchin'],
  ['What is a Hawaiian garland of flowers called?', 'Lei', 'Sarong', 'Kimono'],
  ['Which months are the summer months in the Northern Hemisphere?', 'June, July and August', 'May, June and July', 'July, August and September'],
]);

const SUMMER_WYR = [
  ['Spend the day at the beach', 'Spend the day at the pool'],
  ['Eat ice cream every day', 'Drink lemonade every day'],
  ['Live in a beach hut', 'Live on a houseboat'],
  ['Learn to surf', 'Learn to scuba dive'],
  ['Build a giant sandcastle', 'Dig a huge sand pit'],
  ['Swim with dolphins', 'Snorkel with sea turtles'],
  ['Wear flip-flops all year', 'Wear sunglasses all year'],
  ['Have a water slide at home', 'Have a hot tub at home'],
  ['Eat a giant slice of watermelon', 'Eat a giant ice pop'],
  ['Be a lifeguard', 'Be a beach ice cream vendor'],
  ['Have an endless summer', 'Have an endless snow day'],
  ['Take a boat trip', 'Take a train trip'],
  ['Sleep in a hammock', 'Sleep in a tent'],
  ['Have a tropical island all to yourself', 'Have a private pool in the city'],
  ['Watch the sunrise at the beach', 'Watch the sunset at the beach'],
  ['Have a luau', 'Have a pool party'],
  ['Be able to breathe underwater', 'Be able to walk on water'],
  ['Ride a jet ski', 'Ride a banana boat'],
  ['Find a message in a bottle', "Find a pirate's treasure chest"],
  ['Eat tropical fruit for breakfast', 'Eat pancakes for breakfast'],
  ['Have a pet parrot', 'Have a pet crab'],
  ['Go to a water park', 'Go to a theme park'],
];

const SUMMER_BINGO = [
  'Has gone swimming this summer', 'Has a sunburn right now', 'Can surf', 'Has been snorkeling', 'Has built a sandcastle',
  'Has been to the beach this year', 'Loves watermelon', 'Has a tan line', 'Has been to a water park',
  'Is wearing sunglasses', 'Has a favorite ice cream flavor', 'Has been fishing', 'Has a vacation planned',
  'Can do a cannonball', 'Has ridden a boat', 'Has seen a dolphin in person', 'Has collected seashells',
  'Likes pineapple on pizza', 'Has a favorite beach song', 'Has sung karaoke on vacation', 'Wears sunscreen every day',
  'Has a pool', 'Has a summer birthday', 'Has camped under the stars', 'Has gone to a summer camp',
  'Has caught a firefly', 'Has made a smoothie', 'Has a favorite flip-flop color', 'Has built a bonfire', 'Has tried a tropical fruit',
];

const SUMMER_MIXER = [
  'What is your favorite thing about summer?',
  'What is the best beach you have ever visited?',
  'What is your favorite summer treat?',
  'What was your best summer vacation?',
  'If you could go anywhere tropical, where?',
  'What is your favorite summer song?',
  'What is the funniest thing that ever happened at a pool or beach?',
  'What summer tradition do you love?',
  'Sunrise or sunset: which is better?',
  'What is the best summer job you have ever had?',
  'What is your favorite water activity?',
  'Which animal would you most like to meet in the ocean?',
  'What was your favorite thing to do at summer camp?',
  'What is the best cold drink?',
  'What would be your ideal beach day?',
  'Mountains or beach?',
];

const SUMMER_CATEGORIES = [
  'Things at the beach', 'Sea creatures', 'Ice cream flavors', 'Tropical fruits', 'Things that float',
  'Things in a cooler', 'Summer sports', 'Things you wear to the pool', 'Island names', 'Things that are blue',
  'Things in a beach bag', 'Cold drinks', 'Things with shells', 'Water games', 'Boats', 'Summer songs',
  'Things on a boardwalk', 'Things that are sandy',
];

const SUMMER_WHEEL = [
  'Do a cannonball pose', 'Name three sea animals', 'Hula for ten seconds', 'Share a vacation story',
  'Act like a crab', 'Do your best seagull call', 'Name a tropical fruit', 'Pick the next song',
  'Tell a beach joke', 'Do a surfing pose', 'Share a summer wish', 'Give someone a high five',
  'Spin again', 'Give someone a kind word', 'Build an air sandcastle', 'Pretend to snorkel',
];

const SUMMER_CROSSWORD = [
  ['SUNSHINE', 'Bright light and warmth from the sky'],
  ['BEACH', 'Sandy shore by the sea'],
  ['SANDCASTLE', 'Tower built with a bucket and shovel'],
  ['SURFBOARD', 'Board you ride on a wave'],
  ['LEMONADE', 'Tart and sweet cold drink'],
  ['POPSICLE', 'Frozen treat on a stick'],
  ['SEASHELL', 'Found in the sand and held to your ear'],
  ['VACATION', 'Time off from work or school'],
  ['SNORKEL', 'Tube for breathing while swimming face-down'],
  ['WATERMELON', 'Green outside, pink and juicy inside'],
];

// ---------- Fall Harvest ----------

const FALL_TRIVIA = trivia([
  ['Apple cider is made by pressing which fruit?', 'Apples', 'Pears', 'Grapes'],
  ['In the U.S., what is another name for autumn?', 'Fall', 'Spring', 'Midsummer'],
  ['Which pigment makes leaves green?', 'Chlorophyll', 'Carotene', 'Melanin'],
  ['Which animal is famous for gathering nuts before winter?', 'Squirrel', 'Sheep', 'Giraffe'],
  ['Which country is the home of Oktoberfest?', 'Germany', 'Austria', 'Switzerland'],
  ['Which animal is famous for hibernating in winter?', 'Bear', 'Rabbit', 'Deer'],
  ['Which figure stands in a field to keep birds away?', 'Scarecrow', 'Snowman', 'Mannequin'],
  ['Which grain pops into a fluffy snack when heated?', 'Corn', 'Wheat', 'Rice'],
  ['In which month does fall begin in the Northern Hemisphere?', 'September', 'July', 'November'],
  ['Which U.S. holiday in early September honors workers?', 'Labor Day', 'Memorial Day', 'Veterans Day'],
  ['What do pumpkins grow on?', 'Vines', 'Trees', 'Bushes'],
  ['Which orange root vegetable is crunchy and loved by rabbits?', 'Carrot', 'Radish', 'Beet'],
  ['Which tree gives us maple syrup?', 'Sugar maple', 'Oak', 'Pine'],
  ['Which birds fly south in a V shape?', 'Geese', 'Chickens', 'Penguins'],
  ['Which machine harvests wheat in a field?', 'Combine', 'Bulldozer', 'Tractor trailer'],
  ['What is the full moon nearest the autumn equinox called?', 'Harvest Moon', 'Blue Moon', 'Wolf Moon'],
  ['A baby deer is called what?', 'Fawn', 'Calf', 'Pup'],
  ['Which grain is ground into flour for bread?', 'Wheat', 'Rice', 'Oats'],
  ['Which tree do acorns come from?', 'Oak', 'Maple', 'Birch'],
  ['Where do you pick pumpkins in the fall?', 'A pumpkin patch', 'A pumpkin pool', 'A pumpkin tower'],
  ['Which fruit is dried to make raisins?', 'Grapes', 'Plums', 'Cherries'],
  ['Which vegetable is nicknamed "spud"?', 'Potato', 'Turnip', 'Parsnip'],
  ['Monarch butterflies fly south to which country for winter?', 'Mexico', 'Canada', 'Brazil'],
  ['Which dried fruit is made from plums?', 'Prunes', 'Raisins', 'Dates'],
  ['Which birds do scarecrows try to scare?', 'Crows', 'Hummingbirds', 'Swans'],
  ['Which fall activity involves a trailer pulled by a tractor?', 'Hayride', 'Skiing', 'Surfing'],
  ['What are the walls of a corn maze made from?', 'Cornstalks', 'Bricks', 'Wood fences'],
]);

const FALL_WYR = [
  ['Go apple picking', 'Go pumpkin picking'],
  ['Walk through a corn maze', 'Take a hayride'],
  ['Jump in a giant pile of leaves', 'Roll down a grassy hill'],
  ['Drink warm apple cider', 'Drink hot cocoa'],
  ['Wear cozy sweaters all season', 'Wear a flannel shirt all season'],
  ['Eat caramel apples', 'Eat apple pie'],
  ["Have a bonfire with s'mores", 'Have a campfire with stories'],
  ['Live on a farm', 'Live in a cabin in the woods'],
  ['Carve a pumpkin', 'Bake a pumpkin pie'],
  ['Watch the leaves change color', 'Watch a football game'],
  ['Have fall weather all year', 'Have spring weather all year'],
  ['Pick your own apples at an orchard', 'Pick your own pumpkin at a patch'],
  ['Decorate with colorful leaves', 'Decorate with tiny pumpkins'],
  ['Be a scarecrow for a day', 'Be a farmer for a day'],
  ['Go on a hayride at night', 'Go on a hike at sunset'],
  ['Eat donuts at a fall festival', 'Eat kettle corn at a fall festival'],
  ['Build a leaf fort', 'Build a haystack maze'],
  ['Have a pumpkin spice everything', 'Have an apple spice everything'],
  ['Win a pie-eating contest', 'Win a pumpkin-carving contest'],
  ['Wear a big scarf', 'Wear big boots'],
  ['Walk through a tunnel of orange leaves', 'Walk through a tunnel of red leaves'],
];

const FALL_BINGO = [
  'Has picked apples', 'Has carved a pumpkin', 'Has been through a corn maze', 'Loves pumpkin spice', 'Has raked leaves',
  'Has jumped in a pile of leaves', 'Is wearing a sweater', 'Has a favorite fall candle', 'Has gone on a hayride',
  'Has been to a farmers market', 'Has baked an apple pie', 'Likes hot cider', 'Has toasted a marshmallow',
  'Has watched football this fall', 'Has gone for a fall hike', 'Has a favorite fall color', 'Has a September birthday',
  'Has an October birthday', 'Has seen geese flying south', 'Has made a leaf rubbing', 'Likes caramel apples',
  'Wears boots in the fall', 'Has made soup from scratch', 'Has visited an orchard', 'Has a fireplace',
  'Has put up fall decorations', 'Has cooked with squash', 'Has been to a harvest festival', 'Likes the smell of fall',
  'Has picked a pumpkin',
];

const FALL_MIXER = [
  'What is your favorite thing about fall?',
  'What is your favorite fall food?',
  'Apple pie or pumpkin pie?',
  'What is your favorite fall memory?',
  'What fall activity do you look forward to most?',
  'What is the best fall smell?',
  'Do you have a favorite sweater?',
  'If you could spend a fall day anywhere, where would it be?',
  'What is your favorite fall candle or scent?',
  'What do you like to do on a chilly evening?',
  'What is your favorite fall tradition?',
  'What is your favorite soup or stew?',
  'Which fall color is your favorite?',
  'What was your best harvest festival or fair?',
  'What is the best thing you have ever grown or picked?',
  'What is the best way to enjoy a bonfire?',
];

const FALL_CATEGORIES = [
  'Things that are orange', 'Fall foods', 'Things at a farm', 'Types of apples', 'Fall clothes', 'Things in a barn',
  'Soups', 'Things you rake', 'Things at a fair', 'Pies', 'Fall colors', 'Things that grow on vines',
  'Things in an orchard', 'Gourds and squash', "Things in a campfire s'more", 'Things that fall', 'Autumn sounds',
  'Cozy things',
];

const FALL_WHEEL = [
  'Share your favorite fall food', 'Name three fall colors', 'Do a scarecrow pose', 'Rake an imaginary leaf pile',
  'Do your best owl hoot', 'Name a type of apple', 'Share a harvest story', 'Pick the next song',
  'Tell a fall joke', 'Do a happy dance', 'Share a cozy wish', 'Give someone a compliment',
  'Spin again', 'Walk like a farmer', 'Name a squash', 'Describe the perfect hayride',
];

const FALL_CROSSWORD = [
  ['HARVEST', 'Gathering of crops'],
  ['SCARECROW', 'Straw figure in a field'],
  ['ACORN', 'Nut from an oak tree'],
  ['CIDER', 'Pressed apple drink'],
  ['HAYRIDE', 'Tractor ride on a bumpy trailer'],
  ['MAPLE', 'Tree with red leaves and sweet syrup'],
  ['ORCHARD', 'Field of fruit trees'],
  ['SWEATER', 'Cozy knit top'],
  ['BONFIRE', 'Big outdoor fire for marshmallows'],
  ['PUMPKIN', 'Round orange gourd'],
];

// ---------- Recipe builder ----------

function party(spec) {
  const { label, pools, packs, nameFor = {}, bingo = { n: 4, count: 18 } } = spec;
  const named = (key, fallback) => nameFor[key] ?? fallback;
  return {
    id: spec.id,
    name: spec.name,
    months: spec.months,
    themes: spec.themes,
    captions: spec.captions,
    games: [
      {
        pick: [
          { type: 'wordle', name: named('wordle', `${label} Wordle`), pack: packs.wordle, count: 3 },
          { type: 'crossword', name: named('crossword', `${label} Crossword`), pool: pools.crossword },
        ],
      },
      { type: 'wordsearch', name: named('wordsearch', `${label} Word Search`), pack: packs.search, count: spec.searchCount ?? 12, vary: spec.searchVary },
      { type: 'trivia', name: named('trivia', `${label} Trivia`), pool: pools.trivia, count: 10 },
      {
        pick: [
          { type: 'charades', name: named('charades', `${label} Charades`), pack: packs.charades, count: 30, def: { t: 45 } },
          { type: 'headbands', name: named('headbands', `${label} Headbands`), pack: packs.headbands, count: 25 },
        ],
      },
      { type: 'scatter', name: named('scatter', `${label} Categories`), pool: pools.categories, count: 10, def: { t: 90 } },
      {
        pick: [
          { type: 'mixer', name: named('mixer', `${label} Mixer`), pool: pools.mixer, count: 10 },
          { type: 'bingo', name: named('bingo', `${label} Bingo`), pool: pools.bingo, count: bingo.count, def: { n: bingo.n } },
        ],
      },
      { type: 'wyr', name: 'Would You Rather', pool: pools.wyr, count: 12 },
      { type: 'wheel', name: named('wheel', `${label} Dare Wheel`), pool: pools.wheel, count: 12 },
    ],
  };
}

export const SEASONAL_RECIPES = Object.freeze([
  party({
    id: 'halloween-bash',
    name: 'Halloween Bash',
    months: [10],
    themes: ['spooky'],
    captions: ["Boo! You're invited", 'Trick, treat, repeat', 'Fangs for coming!', 'Spooky season is here'],
    label: 'Halloween',
    packs: { wordle: 'halloween', search: 'halloween', charades: 'halloween', headbands: 'halloween' },
    searchVary: SEARCH_MIXED,
    pools: {
      trivia: HALLOWEEN_TRIVIA, wyr: HALLOWEEN_WYR, bingo: HALLOWEEN_BINGO, mixer: HALLOWEEN_MIXER,
      categories: HALLOWEEN_CATEGORIES, wheel: HALLOWEEN_WHEEL, crossword: HALLOWEEN_CROSSWORD,
    },
    nameFor: { wheel: 'Wheel of Frights', trivia: 'Spooky Trivia' },
  }),
  party({
    id: 'thanksgiving-gathering',
    name: 'Thanksgiving Get-Together',
    months: [11],
    themes: ['garden', 'lodge', 'confetti'],
    captions: ['Gobble, gobble, give thanks', 'Grateful, full and happy', 'Pass the pie, please', 'Together is the best part'],
    label: 'Thanksgiving',
    packs: { wordle: 'food', search: 'holidays', charades: 'food', headbands: 'holidays' },
    searchCount: 10,
    searchVary: SEARCH_EASY,
    pools: {
      trivia: THANKS_TRIVIA, wyr: THANKS_WYR, bingo: THANKS_BINGO, mixer: THANKS_MIXER,
      categories: THANKS_CATEGORIES, wheel: THANKS_WHEEL, crossword: THANKS_CROSSWORD,
    },
    nameFor: { wheel: 'Spin for Thanks', mixer: 'Grateful Chats' },
  }),
  party({
    id: 'valentines-party',
    name: "Valentine's Party",
    months: [2],
    themes: ['candy', 'champagne'],
    captions: ['Love is in the air', 'Sweet on you', 'Be mine, be merry', 'Hearts, treats and friends'],
    label: "Valentine's",
    packs: { wordle: 'love', search: 'love', charades: 'love', headbands: 'love' },
    searchCount: 10,
    searchVary: SEARCH_EASY,
    pools: {
      trivia: LOVE_TRIVIA, wyr: LOVE_WYR, bingo: LOVE_BINGO, mixer: LOVE_MIXER,
      categories: LOVE_CATEGORIES, wheel: LOVE_WHEEL, crossword: LOVE_CROSSWORD,
    },
    nameFor: { wheel: "Cupid's Wheel", mixer: 'Heart to Heart' },
    bingo: { n: 3, count: 12 },
  }),
  party({
    id: 'st-patricks-day',
    name: "St. Patrick's Day Shindig",
    months: [3],
    themes: ['garden'],
    captions: ['Luck of the Irish!', 'Get your green on', 'Shamrocks and good times', 'Pot of gold or bust'],
    label: 'Lucky',
    packs: { wordle: 'holidays', search: 'nature', charades: 'holidays', headbands: 'people' },
    searchCount: 10,
    searchVary: SEARCH_MIXED,
    pools: {
      trivia: PADDY_TRIVIA, wyr: PADDY_WYR, bingo: PADDY_BINGO, mixer: PADDY_MIXER,
      categories: PADDY_CATEGORIES, wheel: PADDY_WHEEL, crossword: PADDY_CROSSWORD,
    },
    nameFor: { trivia: 'Irish Trivia', wheel: 'Lucky Spin Wheel', categories: 'Shamrock Categories' },
  }),
  party({
    id: 'spring-fling',
    name: 'Spring Fling Brunch',
    months: [3, 4],
    themes: ['garden'],
    captions: ['Spring has sprung!', 'Brunch, blooms and bunnies', 'Hop into spring', 'Fresh flowers, fresh fun'],
    label: 'Spring',
    packs: { wordle: 'nature', search: 'nature', charades: 'animals', headbands: 'animals' },
    searchVary: SEARCH_BIG,
    pools: {
      trivia: SPRING_TRIVIA, wyr: SPRING_WYR, bingo: SPRING_BINGO, mixer: SPRING_MIXER,
      categories: SPRING_CATEGORIES, wheel: SPRING_WHEEL, crossword: SPRING_CROSSWORD,
    },
    nameFor: { wheel: 'Spring Spin', mixer: 'Brunch Chat' },
  }),
  party({
    id: 'fourth-of-july',
    name: 'Fourth of July Cookout',
    months: [6, 7],
    themes: ['july4'],
    captions: ['Land of the free, home of the grill', 'Stars, stripes and sparklers', 'Fire up the fireworks!', 'Red, white and BBQ'],
    label: 'Fourth of July',
    packs: { wordle: 'food', search: 'sports', charades: 'sports', headbands: 'music' },
    searchVary: SEARCH_BIG,
    pools: {
      trivia: JULY_TRIVIA, wyr: JULY_WYR, bingo: JULY_BINGO, mixer: JULY_MIXER,
      categories: JULY_CATEGORIES, wheel: JULY_WHEEL, crossword: JULY_CROSSWORD,
    },
    nameFor: {
      crossword: 'Fourth of July Crossword', wordsearch: 'July 4th Word Search', trivia: 'American Trivia',
      scatter: 'Stars and Stripes Letters', wheel: 'Firecracker Wheel',
    },
  }),
  party({
    id: 'summer-splash',
    name: 'Summer Splash',
    months: [6, 7, 8],
    themes: ['ocean', 'tiki'],
    captions: ['Make a splash!', "Sun's out, fun's out", 'Sand, sun and snacks', 'Catch the wave'],
    label: 'Summer',
    packs: { wordle: 'nature', search: 'animals', charades: 'animals', headbands: 'sports' },
    searchVary: SEARCH_BIG,
    pools: {
      trivia: SUMMER_TRIVIA, wyr: SUMMER_WYR, bingo: SUMMER_BINGO, mixer: SUMMER_MIXER,
      categories: SUMMER_CATEGORIES, wheel: SUMMER_WHEEL, crossword: SUMMER_CROSSWORD,
    },
    nameFor: { wheel: 'Splash Wheel', mixer: 'Beach Chat' },
  }),
  party({
    id: 'fall-harvest',
    name: 'Fall Harvest Party',
    months: [9, 10],
    themes: ['garden', 'lodge'],
    captions: ['Fall in love with fall', 'Pumpkins, plaid and pals', 'Cider, sweaters, friends', 'Harvest time, party time'],
    label: 'Harvest',
    packs: { wordle: 'food', search: 'nature', charades: 'kids', headbands: 'food' },
    searchVary: SEARCH_MIXED,
    pools: {
      trivia: FALL_TRIVIA, wyr: FALL_WYR, bingo: FALL_BINGO, mixer: FALL_MIXER,
      categories: FALL_CATEGORIES, wheel: FALL_WHEEL, crossword: FALL_CROSSWORD,
    },
    nameFor: { wheel: 'Wheel of Harvest', mixer: 'Cider Chats' },
  }),
]);
