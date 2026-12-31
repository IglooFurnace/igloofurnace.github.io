// ============================================================
//  YOUR COMMAND CREATIONS
//  This is the only file you need to edit.
//
//  show: true   -> on the website
//  show: false  -> hidden (the command stays saved here)
//
//  thumbnail: the picture on the card. To use your own, put a
//  picture in the "thumbnails" folder and change this line,
//  or just replace the file with one that has the same name.
//  Best size: 1280 x 800 (16:10). JPG or PNG.
//
//  video: paste a YouTube link here to show a "Watch the video"
//  button (leave it '' for none).
//
//  The order here is the order on the website.
// ============================================================
window.CREATIONS = [
  {
    "id": "b2",
    "title": "B-2 Bomber",
    "show": true,
    "thumbnail": "thumbnails/b2.jpg",
    "description": "A B-2 stealth bomber you can fly! You get TNT and a Nuke in your hotbar. TNT blows up when it hits the ground. The Nuke leaves a trail of fire, then makes a huge crater and a mushroom cloud.",
    "controls": ["Right click the B-2 to get in", "Hold W to speed up", "Hold S to slow down", "Look where you want to fly", "Hold the TNT or the Nuke and right click to drop it", "The Nuke takes 5 seconds to reload", "Sneak to get out"],
    "stop": "/kill @e[tag=Bet]",
    "video": "",
    "versions": [
      {
        "label": "Java 1.21.11",
        "file": "commands/b2_1.21.11.txt"
      },
      {
        "label": "Java 26.3+",
        "file": "commands/b2_26.3.txt"
      }
    ]
  },
  {
    "id": "sharks",
    "title": "Sharks",
    "show": true,
    "thumbnail": "thumbnails/sharks.jpg",
    "description": "Sharks show up in the ocean every now and then, and you get a Shark spawn egg too. Type /trigger shark to get another one. If you're in the water a shark circles you a few times, then charges in and bites. Sometimes it grabs you and drags you under, so hit it to make it let go. It's as fast as a boat and still comes after you if you're in one, but it won't break your boat. At the top of the water only its fin and tail stick out. Creative players get left alone.",
    "stop": "/kill @e[tag=Sh]",
    "video": "",
    "versions": [
      {
        "label": "Java 1.21.11",
        "file": "commands/sharks_1.21.11.txt"
      },
      {
        "label": "Java 26.3+",
        "file": "commands/sharks_26.3.txt"
      }
    ]
  },
  {
    "id": "color-vanish",
    "title": "Color Vanish",
    "show": true,
    "thumbnail": "thumbnails/color-vanish.jpg?v=2",
    "description": "Every 1½ minutes a color spins and gets picked, like Green or Red. 10 seconds later the area around you vanishes into the void, except blocks that are that color. If it's Green, grass, leaves and green wool stay. Find the right color and stand on it! There are 21 colors and almost every block has one. You can't spam blocks or run away to stay safe anymore. Everything comes back 10 seconds later.",
    "stop": "/setblock 9200 -60 0 air",
    "video": "",
    "versions": [
      {
        "label": "Java 1.21.11",
        "file": "commands/color-vanish_1.21.11.txt"
      },
      {
        "label": "Java 26.3+",
        "file": "commands/color-vanish_26.3.txt"
      }
    ]
  },
  {
    "id": "null-strike",
    "title": "Null Strike",
    "show": true,
    "thumbnail": "thumbnails/null-strike.jpg",
    "description": "A menu pops up. Pick how many Nulls and portals you want, and tick the box if they should attack you too. Hit Get Rod, cast it and pull it back. Nether portals open where you pointed and the Nulls walk out in netherite armor and attack every player. Type /trigger nullrod to open the menu again. If it says you can't trigger the objective yet, wait a minute or 2 and try again.",
    "stop": "/kill @e[tag=Null]",
    "video": "",
    "versions": [
      {
        "label": "Java 1.21.11",
        "file": "commands/null-strike_1.21.11.txt"
      },
      {
        "label": "Java 26.3+",
        "file": "commands/null-strike_26.3.txt"
      }
    ]
  },
  {
    "id": "fighter-jet",
    "title": "F-22 Fighter Jet",
    "show": true,
    "thumbnail": "thumbnails/fighter-jet-3.jpg",
    "description": "A fighter jet you can actually fly! Keep shooting another jet and it blows up. A friend can ride in the back seat. Crash or land too hard and it explodes.",
    "controls": ["Right click the jet to get in", "Hold W to speed up", "Hold S to slow down", "Look where you want to fly", "Press Space to shoot", "Sneak to get out"],
    "stop": "/kill @e[tag=jet]",
    "video": "",
    "versions": [
      {
        "label": "Java 1.21.11",
        "file": "commands/fighter-jet_1.21.11.txt"
      },
      {
        "label": "Java 26.3+",
        "file": "commands/fighter-jet_26.3.txt"
      }
    ]
  },
  {
    "id": "parachute",
    "title": "Parachute",
    "show": true,
    "thumbnail": "thumbnails/parachute-2.jpg",
    "description": "Gives you a parachute. Jump off something high and right click it while you're falling. You'll glide down slowly, and when you land it goes back in your inventory.",
    "stop": "/scoreboard objectives remove pcu",
    "video": "",
    "versions": [
      {
        "label": "Java 1.21.11",
        "file": "commands/parachute_1.21.11.txt"
      },
      {
        "label": "Java 26.3+",
        "file": "commands/parachute_26.3.txt"
      }
    ]
  },
  {
    "id": "vanish",
    "title": "Letter Vanish",
    "show": true,
    "thumbnail": "thumbnails/vanish-2.jpg",
    "description": "Every 1½ minutes a random letter gets picked. 10 seconds later everything around you disappears except blocks that start with that letter! If it's B, you better be standing on birch. Everything comes back 10 seconds later.",
    "stop": "/setblock 9150 -60 0 air",
    "video": "",
    "versions": [
      {
        "label": "Java 1.21.11",
        "file": "commands/vanish_1.21.11.txt"
      },
      {
        "label": "Java 26.3+",
        "file": "commands/vanish_26.3.txt"
      }
    ]
  },
  {
    "id": "herobrine",
    "title": "Herobrine",
    "show": true,
    "thumbnail": "thumbnails/herobrine-2.jpg",
    "description": "Herobrine is in your world now. Every few minutes he shows up near you, maybe even right behind you, and just stares at you with his glowing eyes. Look at him and he vanishes.",
    "stop": "/scoreboard players set #off hb 1",
    "video": "",
    "versions": [
      {
        "label": "Java 1.21.11",
        "file": "commands/herobrine_1.21.11.txt"
      },
      {
        "label": "Java 26.3+",
        "file": "commands/herobrine_26.3.txt"
      }
    ]
  },
  {
    "id": "seedling",
    "title": "Seedling mob",
    "show": true,
    "thumbnail": "thumbnails/seedling-2.jpg",
    "description": "Gives you a spawn egg for a Seedling mob. Don't hit it, because it fights back.",
    "stop": "",
    "video": "",
    "versions": [
      {
        "label": "Java 1.21.11",
        "file": "commands/seedling_1.21.11.txt"
      },
      {
        "label": "Java 26.3+",
        "file": "commands/seedling_26.3.txt"
      }
    ]
  },
  {
    "id": "lightning-wand",
    "title": "Lightning Wand",
    "show": false,
    "thumbnail": "thumbnails/lightning-wand.jpg",
    "description": "A lightning wand! Right click it and lightning strikes whatever you're looking at, up to 64 blocks away. Type /trigger wand to get another one.",
    "stop": "/clear @a carrot_on_a_stick[custom_data~{lw:1b}]",
    "video": "",
    "versions": [
      {
        "label": "Java 1.21.11",
        "file": "commands/lightning-wand_1.21.11.txt"
      },
      {
        "label": "Java 26.3+",
        "file": "commands/lightning-wand_26.3.txt"
      }
    ]
  },
  {
    "id": "blizzard",
    "title": "Blizzard Mode",
    "show": false,
    "thumbnail": "thumbnails/blizzard.jpg",
    "description": "Starts a huge snowstorm. If you stay outside too long you'll freeze to death! Go inside, stand by a fire, eat soup or wear leather armor to stay warm.",
    "stop": "/scoreboard players set #off bz 1",
    "video": "",
    "versions": [
      {
        "label": "Java 1.21.11",
        "file": "commands/blizzard_1.21.11.txt"
      },
      {
        "label": "Java 26.3+",
        "file": "commands/blizzard_26.3.txt"
      }
    ]
  },
  {
    "id": "chained-together",
    "title": "Chained Together",
    "show": false,
    "thumbnail": "thumbnails/chained-together.jpg",
    "description": "Everyone gets a chain. Right click another player and you're chained together, so you can't get more than 5 blocks apart. If someone falls off a cliff, pull them back up. Sneak and right click to unchain.",
    "stop": "/scoreboard players set #off chid 1",
    "video": "",
    "versions": [
      {
        "label": "Java 1.21.11",
        "file": "commands/chained-together_1.21.11.txt"
      },
      {
        "label": "Java 26.3+",
        "file": "commands/chained-together_26.3.txt"
      }
    ]
  },
  {
    "id": "deep-dig",
    "title": "Deep Dig Trivia",
    "show": false,
    "thumbnail": "thumbnails/deep-dig.jpg",
    "description": "A Minecraft trivia game! Click Play in chat, then answer 7 questions like \"Name a hostile mob\". The rarer your answer, the deeper your block digs.",
    "stop": "/scoreboard players set #off g 1",
    "video": "",
    "versions": [
      {
        "label": "Java 1.21.11",
        "file": "commands/deep-dig_1.21.11.txt"
      }
    ]
  },
  {
    "id": "deep-dig-mp",
    "title": "Deep Dig Trivia: Multiplayer",
    "show": false,
    "thumbnail": "thumbnails/deep-dig-mp.jpg",
    "description": "Deep Dig Trivia with up to 6 players! Everyone gets the same questions, and whoever digs the deepest wins.",
    "stop": "/scoreboard players set #off g 1",
    "video": "",
    "versions": [
      {
        "label": "Java 1.21.11",
        "file": "commands/deep-dig-mp_1.21.11.txt"
      }
    ]
  },
  {
    "id": "deep-dig-addon",
    "title": "Deep Dig Trivia: Bonus Questions",
    "show": false,
    "thumbnail": "thumbnails/deep-dig-addon.jpg",
    "description": "Adds 20 more questions to Deep Dig Trivia. Set up Deep Dig first, then run this.",
    "stop": "",
    "video": "",
    "versions": [
      {
        "label": "Java 1.21.11",
        "file": "commands/deep-dig-addon_1.21.11.txt"
      }
    ]
  },
  {
    "id": "vanish-mp",
    "title": "Letter Vanish: Multiplayer",
    "show": false,
    "thumbnail": "thumbnails/vanish-mp.jpg",
    "description": "Letter Vanish for up to 8 players! Every 1½ minutes a letter gets picked, and everything under every player disappears except blocks that start with that letter.",
    "stop": "/setblock 9150 -60 0 air",
    "video": "",
    "versions": [
      {
        "label": "Java 1.21.11",
        "file": "commands/vanish-mp_1.21.11.txt"
      },
      {
        "label": "Java 26.3+",
        "file": "commands/vanish-mp_26.3.txt"
      }
    ]
  },
  {
    "id": "lightsaber",
    "title": "Lightsaber",
    "show": false,
    "thumbnail": "thumbnails/lightsaber.jpg",
    "description": "A blue lightsaber! Left click to swing it, right click to throw it and it flies back to you.",
    "stop": "",
    "video": "",
    "versions": [
      {
        "label": "Java 1.21.11",
        "file": "commands/lightsaber_1.21.11.txt"
      },
      {
        "label": "Java 26.3+",
        "file": "commands/lightsaber_26.3.txt"
      }
    ]
  }
];
