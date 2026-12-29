// Prompt text for the image model. Used only by the function, never sent to the page.

export const BASE_PROMPT = `Edit the attached selfie photo.

FACE AND IDENTITY (most important):
Keep the person's face exactly as it is in the source photo. Same face shape, eyes, eyebrows, nose, mouth, ears, skin tone, freckles and marks, age, hair color and hairline. Keep the same facial expression as in the original photo.
Their friends must recognize them instantly. This must look like the same real person, not a lookalike.
Do not beautify, smooth the skin, slim, age, de-age, or change gender or ethnicity.
If the person wears glasses in the source photo, keep the same glasses exactly. If they do not, do not add glasses or sunglasses.
Do not add masks, makeup, a beard or a mustache.
Any hat or headwear from the scene must sit above the forehead and must not cover any part of the face.

WHAT TO CHANGE:
Change only the clothes, the body pose below the neck, the props and the background, to place the person in this scene:
{JOB_SCENE}

STYLE:
Photorealistic, like a real photo taken on a phone. Bright, warm, festive lighting.
The humor comes from the situation, the props and the background, never from making fun of the person's face or body.
Family friendly. No violence, no alcohol, no smoking.
Portrait orientation. Frame from the chest up, the face large, sharp and in focus, looking toward the camera.
Do not write any text, letters, numbers, logos or brand names anywhere in the image.`;

export const JOB_SCENES = {
  "shawarma":
    "Working behind the counter of a busy late-night shawarma stand in Israel. Wearing a white apron with sauce stains and a paper cap above the forehead. Holding a long knife next to a giant rotating shawarma spit, steam rising, pitas and salads piled high, a long line of hungry customers waving in the background.",
  "makolet":
    "Standing behind the cash register of a tiny, crowded neighborhood grocery store. Wearing a work vest, holding an old notebook of customers' debts in one hand and a bag of milk in the other. Towers of bread, sunflower seed bags and cans around them, a phone pinned between shoulder and ear.",
  "lifeguard":
    "Sitting on a tall wooden lifeguard tower on a sunny Mediterranean beach. Wearing a red lifeguard shirt, a whistle around the neck, shouting into a big megaphone, with matkot paddles and crowded umbrellas in the background.",
  "magician":
    "Performing as a magician on a small stage at a family party. Wearing a sparkly cape and a bow tie, holding a top hat from which a surprised rabbit is escaping, doves flying out of the sleeve, balloons and confused relatives in the background.",
  "cowshed":
    "Working in a kibbutz dairy barn at sunrise. Wearing rubber boots and work overalls, holding a milk bucket, a curious cow licking their shoulder, hay flying in the air.",
  "wedding-dj":
    "DJ at a huge Israeli wedding hall at 3 a.m. Wearing big headphones around the neck and a shiny jacket, one hand raised to the crowd, colorful lights, confetti and smoke machines behind them.",
  "dog-walker":
    "Being pulled down a city street by fifteen dogs of all sizes on fifteen tangled leashes, hair blown back by the speed, holding a bag of dog treats, a cat watching smugly from a window.",
  "weather":
    "TV weather presenter broadcasting live outside in a crazy storm. Wearing a suit, holding a microphone, an umbrella turned inside out, leaves and a flying rubber chicken passing by, a TV camera crew in the background.",
  "delivery":
    "Pizza delivery rider on a small scooter in heavy rain. Wearing a soaked raincoat and a helmet pushed up above the forehead, holding a tower of ten pizza boxes, splashing through a big puddle.",
  "kindergarten":
    "Kindergarten teacher sitting on a tiny chair in a colorful classroom, covered in finger paint and glitter, surrounded by a happy chaos of toys, paper crowns and toddlers' drawings stuck to the walls.",
  "moon-icecream":
    "Selling ice cream from a small ice cream cart on the surface of the moon. Wearing a space suit with the helmet off, holding a dripping ice cream cone, Earth glowing in the black sky behind them, an astronaut customer waiting in line.",
  "pigeons":
    "Standing in a busy city square, arms wide open, covered with dozens of pigeons sitting on the arms and shoulders, holding a bag of seeds, more pigeons flying around dramatically.",
  "hummus-taster":
    "Professional hummus judge at a hummus competition. Wearing a chef's jacket with a medal, sitting behind a long table of hummus plates, holding a piece of pita like a scientist with a magnifying glass, a judges' scoreboard behind.",
  "penguins":
    "Zookeeper in a snowy penguin enclosure. Wearing a warm zoo uniform, holding a bucket of fish, surrounded by a crowd of penguins all staring at them, one penguin stealing a fish.",
  "rockstar":
    "Rock star on a giant stadium stage. Wearing a leather jacket, holding an electric guitar in the air, fireworks and stage lights behind, a huge crowd with phones up.",
  "fancy-chef":
    "Chef in a very fancy restaurant kitchen. Wearing a tall white chef hat above the forehead, carefully placing a single green pea with tweezers on a huge white plate, other chefs watching in awe.",
  "plant-coach":
    "Life coach for houseplants. Wearing sporty clothes and a whistle, holding a clipboard, motivating a row of potted plants doing \"exercise\" on yoga mats in a sunny living room.",
  "cat-assistant":
    "Personal assistant in a fancy office, holding a coffee tray and a tablet, standing next to a big leather boss chair where a fat cat in a tiny tie sits behind a huge desk.",
  "chicken-bus":
    "Bus driver at the wheel of a city bus, turning back to look at the passengers: every seat is taken by chickens, feathers flying everywhere, one chicken holding a bus ticket.",
  "grandma-support":
    "Tech support agent sitting on a sofa in a grandmother's living room, holding a phone and patiently explaining, wearing a headset around the neck, plates of cookies and tea around, a framed family photo wall behind.",
  "kinneret-pirate":
    "Pirate captain on a small wooden pirate ship sailing on the Sea of Galilee. Wearing a pirate coat and a pirate hat above the forehead, holding a treasure map, a parrot on the shoulder, green hills behind.",
  "banana-farmer":
    "Banana farmer in a green banana plantation, carrying a gigantic bunch of bananas on the shoulder, wearing a work shirt and a bucket hat above the forehead, a tractor behind.",
  "balloon-artist":
    "Balloon artist at a kids' party, wearing a colorful vest, holding a giant tangled balloon animal that looks like nothing, balloons stuck in their pockets and floating around.",
  "ski-instructor":
    "Ski instructor on Mount Hermon on a day with almost no snow, wearing a ski jacket and holding skis, standing on a tiny patch of snow next to green grass, a confused group of students behind.",
  "alien-guide":
    "Tour guide leading a group of friendly green aliens through a busy Israeli city. Wearing a khaki vest and holding up a small bright plain flag. The aliens wear sun hats and cameras around their necks, taking excited photos of a huge traffic jam behind them.",
  "sock-detective":
    "Detective investigating the case of the missing socks in a laundry room. Wearing a classic trench coat, holding up a single striped sock with tweezers like key evidence. Behind them, an investigation board covered with socks connected by red string, and a suspicious washing machine under a bright lamp.",
  "turtle-coach":
    "Soccer coach of a team of turtles on a green soccer field. Wearing a tracksuit and a whistle around the neck, waving both arms with great urgency. Turtles in tiny colorful headbands crawl very slowly toward a ball, and one turtle is asleep in the goal.",
  "goat-yoga":
    "Yoga teacher leading a class of goats on a sunny hilltop. Wearing comfortable sports clothes, sitting cross-legged with a small goat balancing on one shoulder. Behind them, goats stand in funny yoga poses on colorful mats, and one goat is chewing its mat.",
  "mattress-tester":
    "Professional mattress tester at work in a giant mattress showroom. Wearing cozy striped pajamas with a tie, sitting upright on top of a wobbly tower of mattresses that almost reaches the ceiling, holding a clipboard and a fluffy pillow. Feathers float in the air, and serious colleagues in lab coats take measurements below.",
  "ufo-parking":
    "Parking inspector on a city street, standing next to a shiny flying saucer parked badly on the sidewalk. Wearing a plain inspector uniform, holding a small ticket device and a blank paper ticket. A small green alien argues with dramatic hand gestures, and curious neighbors watch from their balconies.",
  "pot-orchestra":
    "Conductor of a kitchenware orchestra on the stage of a grand concert hall. Wearing an elegant black tailcoat, holding a wooden spoon as a baton with one arm raised dramatically. Behind them, musicians in formal clothes passionately play pots, pans, ladles and lids.",
  "dog-pageant":
    "Judge at a glamorous dog beauty pageant. Wearing a fancy sparkly jacket, holding a big golden trophy. Around them on a red carpet, dogs with extravagant hairstyles and bow ties pose proudly, an offended poodle stares at the judge, and photographers' flashes sparkle behind.",
  "sandcastle-realtor":
    "Real estate agent selling a giant sandcastle on a sunny beach. Wearing an elegant suit jacket with rolled-up trousers, proudly presenting the castle with one hand and holding a big golden key in the other. A family of crabs tours the castle like serious buyers, and a wave is getting dangerously close behind.",
  "alpaca-barber":
    "Hairdresser in a stylish salon where all the customers are alpacas. Wearing a black salon apron, holding a comb and a hairdryer. An alpaca with an enormous fluffy hairdo sits in the chair, and more alpacas with hair rollers wait in line behind.",
  "doughnut-factory":
    "Manager of a doughnut factory where the machines have gone out of control. Wearing a white work coat with jam stains, holding a giant jam-filled pastry bag. Hundreds of powdered doughnuts fly off the conveyor belt, and jam splashes everywhere behind them.",
  "falafel-juggler":
    "Circus performer juggling falafel balls in the center of a colorful circus ring. Wearing a sparkly red and gold costume, with a dozen falafel balls flying in an arc above the head, none in front of the face. A seal tries to catch one in an open pita, and the audience cheers behind.",
  "cloud-painter":
    "Professional cloud painter high in the sky, standing on a tall ladder that rises out of the clouds. Wearing paint-stained overalls, holding a long paint roller dripping pink paint. Half of the fluffy clouds are already pink, and an annoyed bird with one pink wing sits on the ladder.",
  "dino-dentist":
    "Dentist treating a huge friendly dinosaur in a dental clinic. Wearing a light blue medical uniform with no face mask, holding a giant toothbrush. The nervous dinosaur sits in a tiny dental chair with its mouth wide open, hugging a teddy bear.",
  "camel-taxi":
    "Taxi driver whose taxi is a camel, stuck in the middle of a desert road. Wearing a casual buttoned shirt, holding the reins in one hand and pointing ahead impatiently with the other. The camel wears a yellow taxi-colored saddle and refuses to move, and tourists with suitcases wait behind.",
  "pet-dragon":
    "Trainer of a small, cute pet dragon in a messy family kitchen. Wearing thick oven gloves and a slightly singed apron, holding a plate of toast. The dragon proudly toasts bread with a tiny flame, smoke curls in the air, and burnt toast is piled everywhere behind.",
};
