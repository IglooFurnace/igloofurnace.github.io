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
    "id": "fighter-jet",
    "title": "Fighter Jet",
    "show": true,
    "thumbnail": "thumbnails/fighter-jet.jpg",
    "description": "Spawns a stone fighter jet with twin tail fins, a glass canopy and landing gear. Run the command again for more jets. Right click the jet to get in. The first player sits in the front seat and flies it; a second player can sit in the back seat and ride along. Riders sit down inside the jet with their head and shoulders under the glass canopy. In third person (F5) the camera zooms out so you can see the whole jet. Hold W to throttle up and S to slow down. The jet flies where you look. Space fires the gun: anything lined up with the nose up to 120 blocks away is hit instantly, including players flying other jets, and a line of sparks shows where you shot. About 3 seconds of steady fire on another jet makes it explode. Sneak to get out (you get slow falling). The jet banks into turns (it tilts around the cockpit, so the riders stay inside the glass), pulls its landing gear up in the air, and stalls if you fly too slowly. If you hit something at speed or land too hard, it crashes and explodes. The first time in a world it needs about 12 seconds to set itself up before you can fly. Works in superflat worlds too.",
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
    "thumbnail": "thumbnails/parachute.jpg",
    "description": "Gives you a Parachute item that looks like a dried kelp block. Right click it while falling: it opens a white wool parachute above you and you float down slowly. When you land it closes and the Parachute comes back to your inventory. It will not open on the ground. The parachute stays right above you even when you move. Works in superflat worlds too: its command blocks spread out sideways just under the ground instead of going deep down.",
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
    "title": "Letter Vanish (single player)",
    "show": true,
    "thumbnail": "thumbnails/vanish.jpg",
    "description": "The single-player version: every 1½ minutes a letter is picked, and 10 seconds later the 20×20 area around you vanishes down past bedrock, except blocks whose name starts with that letter. Everything comes back 10 seconds later.",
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
    "thumbnail": "thumbnails/herobrine.jpg",
    "description": "Builds a Herobrine monument where the command block was (mossy cobblestone, gold, burning netherrack, redstone torches). Every 2 to 5 minutes Herobrine (Steve with glowing white eyes) appears near you, behind you or off to the side, and stares. When you look at him he just vanishes. Place the command block on the surface. Works in superflat worlds too: its command blocks spread out sideways just under the ground instead of going deep down.",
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
    "thumbnail": "thumbnails/seedling.jpg",
    "description": "Gives a spawn egg for a Seedling mob that fights back when you hit it.",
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
    "description": "Gives you a glowing Lightning Wand. Right click it and a spark bolt flies where you look, and lightning strikes whatever it hits first: a mob or a block, up to 64 blocks away. It has a 1 second cooldown. If the bolt would land within 4 blocks of a player (for example a wall right in front of you), it fizzles out in smoke instead, so you can't zap yourself. Type /trigger wand to get another wand. Works for everyone online and in superflat worlds too.",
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
    "description": "Starts a snowstorm as soon as you run the command. Snow falls all around you and piles up on the ground and on roofs. Outside you get colder: a thermometer on the action bar drains, and when it runs low you get hungry and slow. If it runs out you start freezing and can freeze to death. To stay warm, go inside under a roof, stand near a lit campfire or fire, or eat hot soup or stew (+100). Each piece of leather armor slows the cold down, and full leather keeps you from getting colder. You warm back up after you die. Only in the Overworld, and creative players never freeze. Works for everyone online and in superflat worlds too. Stopping it ends the storm, but the snow that fell stays.",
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
    "description": "Everyone online gets a Chain (it looks like a lead). Right click another player with it and you are chained together with a lead that never snaps. You can only get 5 blocks apart: walk further and you drag them along. If someone falls off an edge they hang from the chain without fall damage, and you can pull them back up by walking away from the edge. Chain as many players as you want into one long chain. If you die, you respawn right next to someone in your chain. If you log out, you are removed from the chain. Sneak + right click to unchain yourself. Type /trigger chain to get another Chain. Works in superflat worlds too.",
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
    "description": "A Minecraft trivia game. Click [Play] in chat to start. You get 7 random questions (like \"Name a hostile mob\") with 20 seconds each. Look down, right click the sign, type an answer and press Done. Rarer answers dig your diamond block deeper (Common +10 up to Legendary +100). Small typos get autocorrected, and wrong answers say \"Try again\". 14 questions, each with every answer (460 in all), including old names like Mesa or Zombie Pigman. Add the Bonus Questions add-on for 20 more. The question is shown on the bar at the top of the screen. Barriers keep you in your spot. Single player, one game at a time. At the end you get a pickaxe rank and go back to where you started. Works in superflat worlds too: its command blocks spread out sideways just under the ground instead of going deep down.",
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
    "description": "Deep Dig Trivia for up to 6 players. Someone clicks [Play], everyone else clicks [Join] in chat, then the game starts after 15 seconds (or click [Start now]). Each player gets their own map and their own block: redstone, gold, diamond, iron, netherite and emerald. Everyone gets the same 7 questions on the bar at the top of the screen. Answer on the sign below you; each player can score once per question. The sidebar shows everyone's depth, and the deepest digger wins. 9 questions, each with every answer. Add the Bonus Questions add-on for 25 more. Works in superflat worlds too: its command blocks spread out sideways just under the ground instead of going deep down.",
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
    "title": "Deep Dig Trivia: Bonus Questions (add-on)",
    "show": false,
    "thumbnail": "thumbnails/deep-dig-addon.jpg",
    "description": "An add-on for Deep Dig Trivia: adds 20 more questions with every answer, like \"Name a tool or weapon\", \"Name a flower\", \"Name a music disc\" and \"Name a block that gives off light\" (about 800 answers). Set up Deep Dig first (single player or multiplayer), then paste this into a command block and power it. Chat says \"bonus questions added\" when it is in. Multiplayer also gets the 5 questions it leaves out (biome, ore, enchantment, status effect, villager job). If you set up Deep Dig again, run the add-on again too.",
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
    "title": "Letter Vanish (multiplayer)",
    "show": false,
    "thumbnail": "thumbnails/vanish-mp.jpg",
    "description": "Every 1½ minutes a letter spins and gets picked. After a 10 second countdown, the 20×20 area under every player online (up to 8) vanishes into the void, except blocks whose name starts with that letter. 10 seconds later it all comes back.",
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
    "description": "A blue lightsaber. Left click swings it like a sword, right click throws it and it flies back to you.",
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
