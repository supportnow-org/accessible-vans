/* ──────────────────────────────────────────────────────────────
   SupportNow · Accessible Vans — recommendation engine

   Pure data and pure functions. No DOM, no network, no randomness.
   The same answers always produce the same plan.

   How it works, in order:
     1. GATES     rules that rule a configuration out entirely (physics, not preference)
     2. SCORING   rules that add or subtract points, each carrying the sentence
                  that explains it back to the family
     3. RANKING   highest surviving score wins; ties break toward the cheaper option
     4. PATH      new / used / convert what you own / equipment only
     5. MONEY     cost ranges by configuration and path, plus add-ons, minus
                  what the family can put in, equals the fundraising goal

   Every number in COSTS and every program in FUNDING is an approximate U.S.
   figure meant to help a family set a goal. Verify before launch.
   ────────────────────────────────────────────────────────────── */

var VanEngine = (function () {
  'use strict';

  /* ── The five ways a rider and a chair get into a vehicle ── */

  var CONFIGS = {
    side_infloor: {
      name: 'Side-entry minivan with an in-floor ramp',
      short: 'Side entry, in-floor ramp',
      tagline: 'The most flexible layout, and the most expensive',
      role: 'A side ramp that hides under the floor, so the doorway stays clear',
      icon: 'fa-door-open',
      blurb: 'The floor is lowered 10 to 14 inches and a ramp slides out of a channel under the floor when the sliding door opens. Because the ramp is hidden when it is stowed, the doorway stays completely clear, so everyone else gets in and out normally. Your rider can sit up front, mid-cabin, or in the driver position.',
      cautions: [
        'The ramp needs about 8 feet of clear ground beside the van to come down. Accessible parking spaces are built for this. Curbs and tight garages are not.',
        'The in-floor channel is the part that needs service. Ask what the manual backup is when the ramp fails, and practice it before you need it.'
      ]
    },
    side_foldout: {
      name: 'Side-entry minivan with a fold-out ramp',
      short: 'Side entry, fold-out ramp',
      tagline: 'Everything side entry gives you, for $5,000 to $8,000 less',
      role: 'A side ramp that folds up in the doorway, with fewer parts to fail',
      icon: 'fa-right-to-bracket',
      blurb: 'Same lowered floor and same side door, but the ramp folds up inside the doorway instead of sliding under the floor. Fewer moving parts, a lower price, and it is the layout most used accessible vans on the market already have.',
      cautions: [
        'The ramp needs about 8 feet of clear ground beside the van to come down.',
        'When the ramp is folded up it sits in the doorway, so other passengers step around it to get in.'
      ]
    },
    rear_entry: {
      name: 'Rear-entry minivan',
      short: 'Rear entry',
      tagline: 'Parks anywhere, and typically $10,000 to $20,000 less',
      role: 'A ramp out the back, so you never need room beside the van',
      icon: 'fa-arrow-up-from-bracket',
      blurb: 'The floor is lowered in a channel down the center and the ramp comes out the back. Nothing has to happen beside the van, so you can park at a curb, in a normal space, or between two cars and still get your rider in.',
      cautions: [
        'The chair secures in the middle of the van. Your rider cannot ride up front and cannot drive.',
        'You need clear space behind the van, so back-in spots and tight garages take planning.',
        'A steep driveway makes the rear ramp angle steeper. Try it on your own driveway before you buy.'
      ]
    },
    fullsize_lift: {
      name: 'Full-size van with a platform lift',
      short: 'Full-size with a lift',
      tagline: 'Room and payload a minivan cannot give you',
      role: 'A powered lift and a raised roof, for height and payload a minivan cannot match',
      icon: 'fa-truck-ramp-box',
      blurb: 'A full-size van gets a raised roof, raised doors, and a powered platform lift instead of a ramp. Nobody cuts the floor out, so it keeps its factory ground clearance, and it has the height, length, and payload for tall riders, heavy chairs, two chairs, or a lot of equipment.',
      cautions: [
        'It stands roughly 7 to 9 feet tall with the raised roof. Measure every garage you use, including the ones at the hospital.',
        'Fuel, tires, and brakes all cost more than a minivan, and it is harder to park.'
      ]
    },
    transfer_seat: {
      name: 'A transfer seat and a chair lift',
      short: 'Transfer seat and chair lift',
      tagline: 'The fix most families never hear about',
      role: 'Equipment instead of a conversion, for a rider who can move to a seat',
      icon: 'fa-chair',
      blurb: 'No conversion at all. A powered seat swings out of the vehicle and lowers to chair height so your rider slides across, then a hoist or platform lift loads the empty chair. It solves the same daily problem for a fraction of the money, and it works in vehicles you can buy anywhere.',
      cautions: [
        'It only works as long as the transfer itself is safe. Kids grow and conditions change, so ask yourself whether this still works in three years.',
        'Chair hoists and hitch lifts have a weight rating. Weigh the chair with its batteries in it before you count on one.'
      ]
    }
  };

  /* When scores tie, the cheaper option wins. Fixed order, no randomness. */
  var TIE_ORDER = ['transfer_seat', 'rear_entry', 'side_foldout', 'side_infloor', 'fullsize_lift'];

  var ALL_CONFIGS = Object.keys(CONFIGS);
  var MINIVANS = ['side_infloor', 'side_foldout', 'rear_entry'];
  var CONVERSIONS = ['side_infloor', 'side_foldout', 'rear_entry', 'fullsize_lift'];

  /* ── The questions ──────────────────────────────────────────
     Grouped into steps. `showIf` makes a question conditional.
     ────────────────────────────────────────────────────────── */

  var STEPS = [
    {
      id: 'rider',
      eyebrow: 'The rider',
      title: 'Start with who this van is for',
      sub: 'A van that fits a six year old and a van that fits a nineteen year old are two different vehicles.',
      questions: [
        {
          id: 'who',
          label: 'Who needs the van?',
          type: 'single',
          columns: 2,
          options: [
            { value: 'child', label: 'My child' },
            { value: 'partner', label: 'My spouse or partner' },
            { value: 'parent', label: 'My parent' },
            { value: 'self', label: 'Me' },
            { value: 'other', label: 'Someone else I care for' }
          ]
        },
        {
          id: 'age',
          label: 'About how old are they?',
          help: 'Kids grow, and so do their chairs. It changes what is worth buying today.',
          type: 'single',
          columns: 2,
          options: [
            { value: 'young', label: 'Under 13' },
            { value: 'teen', label: '13 to 17' },
            { value: 'adult', label: '18 to 64' },
            { value: 'senior', label: '65 or older' }
          ]
        }
      ]
    },

    {
      id: 'chair',
      eyebrow: 'The chair',
      title: 'Now the chair, because the chair decides most of this',
      sub: 'Dealers will ask you these two things first. Getting them right saves you months.',
      questions: [
        {
          id: 'chair',
          label: 'What do they use to get around?',
          type: 'single',
          options: [
            { value: 'manual', label: 'A manual wheelchair', note: 'Folds or comes apart, someone can lift it' },
            { value: 'power', label: 'A power wheelchair', note: 'Motorized, usually 250 to 400 pounds with batteries' },
            { value: 'power_tilt', label: 'A power chair with tilt, recline, or a tall back', note: 'Heavier and taller than a standard power chair' },
            { value: 'scooter', label: 'A mobility scooter' },
            { value: 'soon', label: 'Not a chair full time yet, but it is coming' }
          ]
        },
        {
          id: 'height',
          label: 'Sitting in the chair, from the ground to the top of their head, they measure about:',
          help: 'This one answer decides minivan versus full-size more than anything else. A converted minivan gives you roughly 56 inches of door height. Grab a tape measure if you can.',
          type: 'single',
          columns: 2,
          options: [
            { value: 'under56', label: 'Under 4 ft 8 in', note: 'Under 56 inches' },
            { value: 'mid', label: '4 ft 8 in to 5 ft 2 in', note: '56 to 62 inches' },
            { value: 'over62', label: 'Over 5 ft 2 in', note: 'More than 62 inches' },
            { value: 'unsure', label: 'I would be guessing' }
          ]
        }
      ]
    },

    {
      id: 'transfer',
      eyebrow: 'Getting in',
      title: 'How do they get into a vehicle today?',
      sub: 'Be honest about this one. It is the difference between a $6,000 answer and a $70,000 answer.',
      questions: [
        {
          id: 'transfer',
          label: 'Can they move from the chair into a vehicle seat?',
          type: 'single',
          options: [
            { value: 'independent', label: 'Yes, on their own' },
            { value: 'assisted_easy', label: 'Yes with help, and it still feels manageable' },
            { value: 'assisted_hard', label: 'With help, but it is getting hard or unsafe' },
            { value: 'never', label: 'No. They need to ride in their chair' }
          ]
        },
        {
          id: 'handling',
          label: 'When they transfer, what happens to the chair?',
          type: 'single',
          showIf: function (a) { return a.transfer === 'independent' || a.transfer === 'assisted_easy'; },
          options: [
            { value: 'folds', label: 'It folds and goes in the back' },
            { value: 'heavy_lift', label: 'It goes in, but the lifting is the hard part' },
            { value: 'cannot_lift', label: 'There is no lifting it. It is a power chair' }
          ]
        }
      ]
    },

    {
      id: 'seating',
      eyebrow: 'Seats and driving',
      title: 'Where does everyone sit?',
      sub: 'Seating position rules entire layouts in or out before price ever comes up.',
      questions: [
        {
          id: 'position',
          label: 'Where does the rider need to be?',
          type: 'single',
          options: [
            { value: 'front', label: 'Up front, next to the driver', note: 'Being part of the conversation matters' },
            { value: 'anywhere', label: 'Anywhere in the van is fine' },
            { value: 'drives', label: 'In the driver seat', note: 'They drive, or they want to' }
          ]
        },
        {
          id: 'riders',
          label: 'Who else is in the van on a normal day?',
          type: 'single',
          columns: 2,
          options: [
            { value: 'small', label: 'The rider and one or two of us' },
            { value: 'medium', label: 'The rider plus three or four' },
            { value: 'large', label: 'The rider plus five or more' },
            { value: 'two_chairs', label: 'Two wheelchair riders' }
          ]
        }
      ]
    },

    {
      id: 'place',
      eyebrow: 'Where you live',
      title: 'Where the van parks, and what it drives on',
      sub: 'Families skip this and regret it. A ramp that cannot come down where you park is not a ramp.',
      questions: [
        {
          id: 'parking',
          label: 'Where does the van sit at night?',
          type: 'single',
          columns: 2,
          options: [
            { value: 'driveway', label: 'Driveway or open lot' },
            { value: 'garage', label: 'A home garage' },
            { value: 'low_garage', label: 'A parking garage or carport with a low ceiling', note: 'Under about 7 feet' },
            { value: 'street', label: 'On the street, usually parallel parked' }
          ]
        },
        {
          id: 'roads',
          label: 'What is the driving like where you live?',
          type: 'single',
          columns: 2,
          options: [
            { value: 'city', label: 'Mostly paved streets and parking lots' },
            { value: 'snow', label: 'Snow, ice, and salt for months' },
            { value: 'rough', label: 'A steep driveway, gravel, or rough roads' },
            { value: 'highway', label: 'Long highway miles, a lot of them' }
          ]
        }
      ]
    },

    {
      id: 'money',
      eyebrow: 'Money and timing',
      title: 'Last few. This is how we set your goal.',
      sub: 'No wrong answers here. We subtract what you already have from what it costs, and the difference is what you raise.',
      questions: [
        {
          id: 'have',
          label: 'What could your family put toward this today?',
          help: 'Savings, a trade-in, money already promised by family. A rough number is fine.',
          type: 'single',
          columns: 2,
          options: [
            { value: 'lt5', label: 'Under $5,000' },
            { value: '5to15', label: '$5,000 to $15,000' },
            { value: '15to35', label: '$15,000 to $35,000' },
            { value: 'gt35', label: 'More than $35,000' }
          ]
        },
        {
          id: 'when',
          label: 'When do you need it?',
          type: 'single',
          columns: 2,
          options: [
            { value: 'now', label: 'We needed it months ago' },
            { value: 'soon', label: 'In the next 3 to 6 months' },
            { value: 'year', label: 'Sometime this year' },
            { value: 'planning', label: 'Just starting to plan' }
          ]
        },
        {
          id: 'own',
          label: 'Do you already own a van?',
          type: 'single',
          columns: 2,
          options: [
            { value: 'newish_minivan', label: 'Yes, a minivan from about 2013 or newer' },
            { value: 'old_minivan', label: 'Yes, but it is older or high mileage' },
            { value: 'fullsize', label: 'Yes, a full-size van' },
            { value: 'no', label: 'No' }
          ]
        },
        {
          id: 'help',
          label: 'Does any of this describe your family?',
          help: 'Check everything that applies. Each one opens a different door to money.',
          type: 'multi',
          columns: 2,
          optional: true,
          options: [
            { value: 'veteran', label: 'A veteran or active duty service member' },
            { value: 'worker', label: 'The rider works or wants to' },
            { value: 'waiver', label: 'The rider is on a Medicaid waiver' },
            { value: 'community', label: 'We have a church, school, or team behind us' }
          ]
        }
      ]
    }
  ];

  /* ── The rules ──────────────────────────────────────────────
     `out`      rules the configuration out. Physical constraints only.
     `add`      moves the score. Negative numbers are real penalties.
     `because`  the exact sentence the family reads back.
     `note`     surfaces as a heads up on the plan.
     ────────────────────────────────────────────────────────── */

  var RULES = [

    /* Height. The single biggest fork in the road. */
    {
      id: 'height-over-62',
      when: function (a) { return a.height === 'over62'; },
      because: 'You told us your rider sits more than 62 inches tall in their chair. A converted minivan gives you about 56 inches of door height, so they would be ducking hard every single time. A raised roof buys you another 10 to 15 inches.',
      out: MINIVANS,
      add: { fullsize_lift: 7 }
    },
    {
      id: 'height-borderline',
      when: function (a) { return a.height === 'mid'; },
      because: 'At 56 to 62 inches seated, your rider is right at the edge of what a minivan doorway allows. Some conversions get you to 60 inches, most do not.',
      add: { fullsize_lift: 4, side_infloor: -3, side_foldout: -3, rear_entry: -3 },
      note: 'Before you sign anything, roll your rider up the ramp of the actual van. Seated height between 56 and 62 inches is exactly where families find out the hard way.'
    },
    {
      id: 'height-unknown',
      when: function (a) { return a.height === 'unsure'; },
      because: '',
      note: 'Measure this week: ground to the top of their head while they are sitting in the chair. Under 56 inches means a minivan is on the table. Over 62 inches means it is not. This is the measurement that changes your plan.'
    },

    /* Seating position and driving. */
    {
      id: 'wants-to-drive',
      when: function (a) { return a.position === 'drives'; },
      because: 'Your rider drives, or wants to. A rear-entry conversion secures the chair behind the front seats with no path forward, so it is out. Driving from a chair needs a flat, clear run from the door to the driver position, which is exactly what an in-floor ramp gives you.',
      out: ['rear_entry'],
      add: { side_infloor: 7, side_foldout: 3, fullsize_lift: 2 },
      note: 'Book a certified driver rehabilitation specialist evaluation before you buy anything. They tell you which controls your rider needs, and most funding programs require that evaluation on file anyway.'
    },
    {
      id: 'rides-up-front',
      when: function (a) { return a.position === 'front'; },
      because: 'Riding up front next to the driver means side entry. Rear-entry vans put the chair in the middle of the van, behind the front seats, every time.',
      out: ['rear_entry'],
      add: { side_infloor: 5, side_foldout: 4, fullsize_lift: 1, transfer_seat: 3 }
    },

    /* Transfers. The difference between a $6,000 answer and a $70,000 one. */
    {
      id: 'must-ride-in-chair',
      when: function (a) { return a.transfer === 'never'; },
      because: 'Your rider stays in their chair, so the van has to let the chair roll in and lock down. That is a floor conversion or a lift, not a seat.',
      out: ['transfer_seat'],
      add: { side_infloor: 4, side_foldout: 4, rear_entry: 4, fullsize_lift: 4 }
    },
    {
      id: 'transfers-are-failing',
      when: function (a) { return a.transfer === 'assisted_hard'; },
      because: 'You told us the transfers are getting hard or unsafe. A transfer seat only helps while the transfer itself is safe, so it is off the table. Buy for where you are heading, not where you are.',
      out: ['transfer_seat'],
      add: { side_infloor: 4, side_foldout: 4, rear_entry: 4, fullsize_lift: 4 }
    },
    {
      id: 'independent-transfer-folding-chair',
      when: function (a) { return a.transfer === 'independent' && a.handling === 'folds'; },
      because: 'Your rider transfers on their own and the chair folds. This is the situation where families spend $6,000 instead of $70,000 and solve the exact same daily problem. Start here before you look at a single conversion.',
      add: { transfer_seat: 10 }
    },
    {
      id: 'assisted-transfer-folding-chair',
      when: function (a) { return a.transfer === 'assisted_easy' && a.handling === 'folds'; },
      because: 'They transfer with help and the chair folds, so a powered transfer seat that swings out and lowers to chair height may be all you actually need.',
      add: { transfer_seat: 7 }
    },
    {
      id: 'lifting-is-the-problem',
      when: function (a) { return a.handling === 'heavy_lift'; },
      because: 'The transfer works. The lifting is what is wrecking you. A chair hoist takes that out of your day for a few thousand dollars without touching the floor of the van.',
      add: { transfer_seat: 6, rear_entry: 2 }
    },
    {
      id: 'chair-cannot-be-lifted',
      when: function (a) { return a.handling === 'cannot_lift'; },
      because: 'They can transfer, but that power chair is not going in a trunk. The chair still has to get into the van somehow, which means a ramp, a lift, or an exterior hoist rated for its weight.',
      add: { side_infloor: 3, side_foldout: 3, rear_entry: 3, fullsize_lift: 3, transfer_seat: 1 }
    },
    {
      id: 'tilt-chair-too-heavy-to-hoist',
      when: function (a) { return a.chair === 'power_tilt' && a.handling === 'cannot_lift'; },
      because: 'Tilt and recline power chairs run 350 to 500 pounds with the batteries in. That is past what a hitch or trunk hoist will carry, so the chair has to ride inside the van.',
      out: ['transfer_seat']
    },
    {
      id: 'scooter-rider',
      when: function (a) { return a.chair === 'scooter'; },
      because: 'Scooters are the easiest case on this list. A hitch-mounted lift carries the scooter outside the vehicle and your rider moves to a normal seat, which almost never justifies a conversion.',
      add: { transfer_seat: 6, rear_entry: 1 }
    },
    {
      id: 'chair-is-coming',
      when: function (a) { return a.chair === 'soon'; },
      because: 'A chair is coming. Buy for the chair you will have in three years, not the mobility you have this month, because you do not want to do this twice.',
      add: { side_infloor: 2, side_foldout: 2, rear_entry: 2, fullsize_lift: 2 }
    },

    /* Family size. */
    {
      id: 'big-family',
      when: function (a) { return a.riders === 'large'; },
      because: 'A converted minivan usually seats four people plus the chair. With five or more riding along, somebody gets left home every trip. A full-size van has the length and the payload for all of you.',
      add: { fullsize_lift: 5, rear_entry: -2, side_infloor: -1, side_foldout: -1 }
    },
    {
      id: 'two-wheelchair-riders',
      when: function (a) { return a.riders === 'two_chairs'; },
      because: 'Two chairs will not go through one rear channel, and two secured positions plus the rest of your family is more floor than a minivan has.',
      out: ['rear_entry'],
      add: { fullsize_lift: 8, side_infloor: 1 }
    },
    {
      id: 'small-household',
      when: function (a) { return a.riders === 'small'; },
      because: 'With a small group riding along, you do not need the seats a full-size van gives up its fuel economy to carry.',
      add: { rear_entry: 3, transfer_seat: 1, fullsize_lift: -2 }
    },
    {
      id: 'doorway-stays-clear',
      when: function (a) { return a.riders === 'medium' || a.riders === 'large' || a.riders === 'two_chairs'; },
      because: 'With a full van, an in-floor ramp earns its price. It hides under the floor, so the doorway stays clear and everybody else gets in and out without waiting on the ramp.',
      add: { side_infloor: 3 }
    },

    /* Parking. Where the ramp actually has to come down. */
    {
      id: 'street-parking',
      when: function (a) { return a.parking === 'street'; },
      because: 'You park at the curb. A side ramp needs roughly 8 feet of clear ground beside the van to come down, and at a curb that is the traffic lane. A rear ramp deploys behind the van, where you already have room.',
      add: { rear_entry: 9, side_infloor: -6, side_foldout: -6 }
    },
    {
      id: 'driveway-parking',
      when: function (a) { return a.parking === 'driveway'; },
      because: 'You have open space beside the van at home, which is exactly what a side ramp needs.',
      add: { side_infloor: 3, side_foldout: 3 }
    },
    {
      id: 'home-garage',
      when: function (a) { return a.parking === 'garage'; },
      because: 'A home garage works for any of these, as long as you measure it first.',
      add: { rear_entry: 1, side_foldout: 1 },
      note: 'Measure your garage before you buy. To deploy a side ramp inside it you need about 8 feet of clear floor beside the van. To use a rear ramp you need that much behind it. Most families end up deploying in the driveway instead, which is fine, just know it now.'
    },
    {
      id: 'low-ceiling-parking',
      when: function (a) { return a.parking === 'low_garage'; },
      because: 'A full-size van with a raised roof stands roughly 7 to 9 feet tall. It will not clear a low ceiling, and there is no version of this that fits.',
      out: ['fullsize_lift'],
      add: { side_infloor: 3, side_foldout: 3, rear_entry: 3 },
      soft: true
    },

    /* Roads and weather. */
    {
      id: 'snow-and-salt',
      when: function (a) { return a.roads === 'snow'; },
      because: 'Converting a minivan means dropping the floor 10 to 14 inches, and you lose that much ground clearance in snow. An in-floor ramp is worse still: its channel sits under the van collecting salt and slush, and a frozen in-floor ramp strands you in a parking lot.',
      add: { side_infloor: -4, side_foldout: 2, rear_entry: 2, fullsize_lift: 3, transfer_seat: 2 },
      note: 'Ask specifically about all-wheel drive. Some Sienna conversions offer it, and in a place with real winters it is worth the wait for the right van.'
    },
    {
      id: 'rough-roads',
      when: function (a) { return a.roads === 'rough'; },
      because: 'A lowered floor sits 10 to 14 inches closer to the ground, and that is exactly what drags on a steep driveway or a gravel road. A full-size van keeps its factory ground clearance because nobody cut the floor out of it.',
      add: { side_infloor: -4, side_foldout: -4, rear_entry: -4, fullsize_lift: 6, transfer_seat: 3 }
    },
    {
      id: 'highway-miles',
      when: function (a) { return a.roads === 'highway'; },
      because: 'At the miles you drive, fuel is a real line in your budget. A full-size van will roughly double it compared to a minivan, and a hybrid minivan will cut it again.',
      add: { fullsize_lift: -3, side_infloor: 1, side_foldout: 1, rear_entry: 1, transfer_seat: 1 }
    },
    {
      id: 'city-driving',
      when: function (a) { return a.roads === 'city'; },
      because: 'City parking rewards the van that needs the least room to unload.',
      add: { rear_entry: 2, fullsize_lift: -1 }
    },

    /* Money. */
    {
      id: 'tight-budget',
      when: function (a) { return a.have === 'lt5' || a.have === '5to15'; },
      because: 'With what you can put in today, the gap you fundraise matters more than the feature list. A fold-out ramp costs $5,000 to $8,000 less than in-floor and there is less in it to break, and rear entry saves more still.',
      add: { side_foldout: 3, rear_entry: 3, transfer_seat: 3, side_infloor: -2 }
    },
    {
      id: 'room-to-invest',
      when: function (a) { return a.have === 'gt35'; },
      because: 'You are starting with real money down, which puts a new build with a full warranty within reach of a normal fundraiser.',
      add: { side_infloor: 2 }
    },

    /* Growing kids. */
    {
      id: 'still-growing',
      when: function (a) { return a.age === 'young'; },
      because: 'Your child is still growing, and so is their chair. The van that fits today may not fit in five years, which is an argument for spending less now and buying again later rather than buying the most expensive version of the wrong size.',
      add: { rear_entry: 1 },
      note: 'Ask the dealer what your rider looks like in this van at their projected adult height. Any good mobility dealer has had this conversation a hundred times.'
    }
  ];

  /* ── Acquisition path ────────────────────────────────────── */

  var PATHS = {
    used: {
      key: 'used',
      name: 'Buy a used accessible van',
      blurb: 'Somebody else already paid for the conversion. A used van from a mobility dealer is the single biggest lever families have on this number, and it is sitting on a lot right now instead of eight weeks out.'
    },
    convert: {
      key: 'convert',
      name: 'Convert the van you already own',
      blurb: 'You already own the expensive part. If your van qualifies, you only raise for the conversion, which cuts the number in half or better.'
    },
    new: {
      key: 'new',
      name: 'Buy a new conversion',
      blurb: 'Built to order on a new vehicle, with a factory warranty on the van and a structural warranty on the conversion. The most money and the least uncertainty.'
    },
    equip: {
      key: 'equip',
      name: 'Add the equipment to a vehicle you can already buy',
      blurb: 'No conversion, no mobility dealer inventory to wait on. A certified installer puts a transfer seat and a chair lift into a vehicle you own or one you buy off any lot.'
    }
  };

  var PATH_RULES = [
    {
      id: 'own-a-convertible-van',
      when: function (a, cfg) { return a.own === 'newish_minivan' && MINIVANS.indexOf(cfg) > -1; },
      because: 'You already own a minivan from the last dozen model years. If it qualifies, you raise for the conversion only and skip the price of the vehicle entirely.',
      add: { convert: 9 },
      note: 'Call a mobility dealer with your VIN and your mileage before you plan around this. Many converters will only work with a van from roughly the last five model years with under about 60,000 miles, because they are putting a structural warranty on it.'
    },
    {
      id: 'own-a-fullsize',
      when: function (a, cfg) { return a.own === 'fullsize' && cfg === 'fullsize_lift'; },
      because: 'You already own a full-size van. Adding a lift and raising the door is a fraction of buying a converted one.',
      add: { convert: 9 }
    },
    {
      id: 'own-an-older-van',
      when: function (a) { return a.own === 'old_minivan'; },
      because: 'Your current van is older or high mileage, and converters will not put a structural warranty on a vehicle they do not trust. Plan on a different van rather than converting this one.',
      add: { convert: -6, used: 3 }
    },
    {
      id: 'needed-it-yesterday',
      when: function (a) { return a.when === 'now'; },
      because: 'You needed this months ago. A new conversion is built to order and takes weeks to months from order to keys, and a conversion of your own van takes your van away for several weeks. A used van on a dealer lot you can drive home.',
      add: { used: 7, new: -4, convert: -3 }
    },
    {
      id: 'soon-not-urgent',
      when: function (a) { return a.when === 'soon'; },
      because: 'Three to six months is enough runway to fundraise and still shop, so you are not forced into the first van you find.',
      add: { used: 2 }
    },
    {
      id: 'planning-ahead',
      when: function (a) { return a.when === 'year' || a.when === 'planning'; },
      because: 'You have time, which is the one thing that makes a new build reasonable. It also means you can wait for the right used van instead of taking whatever is on the lot in April.',
      add: { new: 3, used: 1 }
    },
    {
      id: 'stretch-the-dollars',
      when: function (a) { return a.have === 'lt5' || a.have === '5to15'; },
      because: 'Every dollar you do not have to raise is a month you do not have to spend raising it. Used gets your family into a van sooner.',
      add: { used: 5, new: -2 }
    },
    {
      id: 'can-fund-new',
      when: function (a) { return a.have === 'gt35'; },
      because: 'With that much down, a new conversion and its warranty is a realistic fundraising goal rather than a fantasy.',
      add: { new: 4 }
    },
    {
      id: 'growing-rider-buy-used',
      when: function (a) { return a.age === 'young'; },
      because: 'A young rider means you are likely doing this again in five to eight years. Spending less this time leaves room to do it right the second time.',
      add: { used: 3 }
    },
    {
      id: 'hard-winters-used',
      when: function (a) { return a.roads === 'snow'; },
      because: 'Road salt is hard on a conversion. Buying used lets you inspect how a conversion has actually held up instead of finding out on your own new van.',
      add: { used: 1 }
    }
  ];

  var PATH_TIE_ORDER = ['convert', 'used', 'new'];

  /* ── Money ──────────────────────────────────────────────────
     Approximate U.S. ranges, in dollars. Verify before launch.
     ────────────────────────────────────────────────────────── */

  var COSTS = {
    side_infloor:  { new: [78000, 105000], used: [35000, 65000], convert: [24000, 40000] },
    side_foldout:  { new: [70000,  95000], used: [30000, 58000], convert: [18000, 32000] },
    rear_entry:    { new: [55000,  80000], used: [22000, 48000], convert: [15000, 28000] },
    fullsize_lift: { new: [65000, 105000], used: [25000, 60000], convert: [8000,  20000] },
    transfer_seat: { new: [42000,  68000], used: [15000, 34000], convert: [3000,  16000], equip: [3000, 16000] }
  };

  var COST_LABELS = {
    new: 'New van and conversion',
    used: 'Used accessible van',
    convert: 'Conversion of the van you own',
    equip: 'Transfer seat and chair lift, installed'
  };

  var CONTRIBUTION = { lt5: 0, '5to15': 5000, '15to35': 15000, gt35: 35000 };
  var CONTRIBUTION_LABEL = {
    lt5: 'under $5,000',
    '5to15': '$5,000 to $15,000',
    '15to35': '$15,000 to $35,000',
    gt35: 'more than $35,000'
  };

  /* ── Funding programs ───────────────────────────────────── */

  var FUNDING = [
    {
      id: 'rebate',
      when: function (a, plan) { return plan.path.key === 'new'; },
      title: 'Manufacturer mobility rebate',
      body: 'Toyota, Honda, Chrysler, and Kia each reimburse up to about $1,000 toward adaptive equipment on a new vehicle. It is a form, not a competition, and almost nobody fills it out.'
    },
    {
      id: 'va',
      when: function (a) { return (a.help || []).indexOf('veteran') > -1; },
      title: 'VA automobile allowance and adaptive equipment',
      body: 'For a service-connected disability, the VA pays a one-time automobile allowance toward the vehicle and separately covers adaptive equipment, including on a vehicle the veteran already owns. Start with VA Form 21-4502.'
    },
    {
      id: 'vr',
      when: function (a) { return (a.help || []).indexOf('worker') > -1 || a.position === 'drives'; },
      title: 'State vocational rehabilitation',
      body: 'When the modification is what gets your rider to a job or to school, state VR will sometimes pay for the vehicle modification outright. They fund the equipment, not the vehicle, and they will want a driver evaluation on file.'
    },
    {
      id: 'waiver',
      when: function (a) { return (a.help || []).indexOf('waiver') > -1; },
      title: 'Your Medicaid waiver',
      body: 'Many state HCBS waivers cover vehicle modification as a line item, meaning the ramp, the lift, and the tie-downs, though not the van itself. Ask your case manager for the exact service name in your state and what the lifetime cap is.'
    },
    {
      id: 'community',
      when: function (a) { return (a.help || []).indexOf('community') > -1; },
      title: 'The people already standing with you',
      body: 'You told us you have a church, a school, or a team behind you. That is the largest asset on this page. A fundraiser is simply how you let them in on something that matters.'
    },
    {
      id: 'atloan',
      when: function () { return true; },
      title: 'Your state assistive technology program',
      body: 'Nearly every state runs an alternative financing program with low-interest loans built for exactly this purchase, including for families banks would turn down. Search for your state name plus "assistive technology act program".'
    },
    {
      id: 'clubs',
      when: function () { return true; },
      title: 'Service clubs and condition-specific foundations',
      body: 'Elks, Lions, Rotary, Kiwanis, and Variety fund vans at the local level, and groups like MDA and UCP have equipment funds. They give to a specific family with a specific number, which is what your plan now gives you.'
    },
    {
      id: 'rent',
      when: function (a) { return a.when === 'now'; },
      title: 'Rent while you raise',
      body: 'An accessible van rents for roughly $100 to $200 a day. If you needed this months ago, renting for the weekends that matter buys you the time to do the buying part right.'
    }
  ];

  /* ── Next moves ─────────────────────────────────────────── */

  var NEXT_MOVES = [
    {
      when: function () { return true; },
      text: 'Measure the chair: width at the widest point, height with your rider sitting in it, and total weight with the batteries in. Every conversation with a dealer starts with those three numbers.'
    },
    {
      when: function (a) { return a.height === 'unsure' || a.height === 'mid'; },
      text: 'Measure seated height specifically, ground to the top of their head. It is the number that decides minivan versus full-size, and right now it is the biggest unknown in your plan.'
    },
    {
      when: function () { return true; },
      text: 'Find a NMEDA Quality Assurance Program dealer near you. QAP dealers are audited on how they install and service this equipment, and a cheap install of a $20,000 ramp is not a bargain.'
    },
    {
      when: function (a, plan) { return plan.path.key === 'used'; },
      text: 'Have the conversion inspected, not just the van. Ask how many ramp cycles it has, whether the structural warranty transfers to you, and whether the converter is still in business.'
    },
    {
      when: function (a, plan) { return plan.path.key === 'convert'; },
      text: 'Call a mobility dealer with your VIN and mileage before you build a plan around converting your van. Get the yes or no in writing this month.'
    },
    {
      when: function (a, plan) { return plan.config === 'side_infloor' || plan.config === 'side_foldout'; },
      text: 'Go measure where you park, at home and at work. You need about 8 feet of clear ground beside the van for the ramp. Do it with a tape measure, not by eye.'
    },
    {
      when: function (a, plan) { return plan.config === 'rear_entry'; },
      text: 'Take a rear-entry van up your own driveway before you buy. A slope that is nothing in a car makes the rear ramp angle noticeably steeper.'
    },
    {
      when: function (a, plan) { return plan.config === 'fullsize_lift'; },
      text: 'Measure the height of every garage you use, including the ones at the hospital and the school. Write the van height on a card and keep it in your wallet.'
    },
    {
      when: function (a, plan) { return plan.config === 'transfer_seat'; },
      text: 'Ask the installer for the seat weight rating and the lift weight rating in writing, and weigh the chair with the batteries in it. Those two numbers have to line up.'
    },
    {
      when: function (a) { return a.position === 'drives'; },
      text: 'Schedule a certified driver rehabilitation specialist evaluation now. It takes weeks to get in, it tells you which controls to buy, and most funding programs require it anyway.'
    },
    {
      when: function () { return true; },
      text: 'Bring your own chair to the demo and get in the van yourself. No brochure measurement replaces rolling up the ramp and sitting in the space.'
    },
    {
      when: function () { return true; },
      text: 'Rent an accessible van for one weekend before you commit. At $100 to $200 a day it is the cheapest tuition available on a decision this size.'
    }
  ];

  /* ── Helpers ─────────────────────────────────────────────── */

  function emptyMap(keys, value) {
    var out = {};
    keys.forEach(function (k) { out[k] = typeof value === 'function' ? value() : value; });
    return out;
  }

  function roundTo(n, step) { return Math.round(n / step) * step; }

  function money(n) { return '$' + Math.round(n).toLocaleString('en-US'); }

  function range(pair) { return money(pair[0]) + ' to ' + money(pair[1]); }

  /* ── Configuration scoring ──────────────────────────────── */

  function scoreConfigs(answers, relaxed) {
    var scores = emptyMap(ALL_CONFIGS, 0);
    var reasons = emptyMap(ALL_CONFIGS, function () { return []; });
    var blockers = emptyMap(ALL_CONFIGS, function () { return []; });
    var notes = [];
    var trace = [];

    RULES.forEach(function (rule) {
      if (relaxed.indexOf(rule.id) > -1) return;
      if (!rule.when(answers)) return;

      trace.push({ id: rule.id, because: rule.because, out: rule.out || [], add: rule.add || {} });

      (rule.out || []).forEach(function (key) { blockers[key].push(rule.because); });

      Object.keys(rule.add || {}).forEach(function (key) {
        scores[key] += rule.add[key];
        reasons[key].push({ text: rule.because, points: rule.add[key], ruleId: rule.id });
      });

      if (rule.note) notes.push(rule.note);
    });

    return { scores: scores, reasons: reasons, blockers: blockers, notes: notes, trace: trace };
  }

  function rank(scores, blockers) {
    return ALL_CONFIGS
      .filter(function (key) { return blockers[key].length === 0; })
      .sort(function (a, b) {
        if (scores[b] !== scores[a]) return scores[b] - scores[a];
        return TIE_ORDER.indexOf(a) - TIE_ORDER.indexOf(b);
      });
  }

  /* Gates marked `soft` get relaxed, in this order, only when every
     configuration has been ruled out. The tradeoff is shown to the family. */
  var RELAXABLE = RULES.filter(function (r) { return r.soft; }).map(function (r) { return r.id; });

  var RELAX_TRADEOFF = {
    'low-ceiling-parking': 'Nothing fits both your rider and a low ceiling. A van tall enough for your rider will not fit under that roof, so plan on parking it outside or finding a different spot. That is the honest answer, and it is worth knowing before you shop.'
  };

  /* ── Path scoring ───────────────────────────────────────── */

  function scorePath(answers, config) {
    if (config === 'transfer_seat') {
      var key = answers.own === 'no' ? (answers.have === 'gt35' ? 'new' : 'used') : 'equip';
      var blurb = key === 'equip'
        ? 'You already have a vehicle. A certified installer puts the seat and the lift into it, and you never buy a van at all.'
        : 'You need a vehicle first, but it can be any vehicle the equipment fits, bought anywhere, not a converted van from a mobility dealer.';
      return {
        path: { key: key, name: PATHS.equip.name, blurb: blurb },
        reasons: [{ text: 'A transfer seat and a chair lift are equipment, not a conversion, so the vehicle underneath them is an ordinary vehicle.', points: 0 }],
        notes: [],
        trace: []
      };
    }

    var scores = { new: 0, used: 2, convert: 0 };
    var reasons = { new: [], used: [], convert: [] };
    var notes = [];
    var trace = [];

    /* Converting is only on the table if the family owns the right vehicle. */
    var ownsRight = (answers.own === 'newish_minivan' && MINIVANS.indexOf(config) > -1) ||
                    (answers.own === 'fullsize' && config === 'fullsize_lift');
    if (!ownsRight) scores.convert = -99;

    PATH_RULES.forEach(function (rule) {
      if (!rule.when(answers, config)) return;
      trace.push({ id: rule.id, because: rule.because, add: rule.add });
      Object.keys(rule.add).forEach(function (key) {
        scores[key] += rule.add[key];
        reasons[key].push({ text: rule.because, points: rule.add[key], ruleId: rule.id });
      });
      if (rule.note) notes.push(rule.note);
    });

    var winner = ['new', 'used', 'convert'].sort(function (a, b) {
      if (scores[b] !== scores[a]) return scores[b] - scores[a];
      return PATH_TIE_ORDER.indexOf(a) - PATH_TIE_ORDER.indexOf(b);
    })[0];

    return {
      path: PATHS[winner],
      reasons: reasons[winner].filter(function (r) { return r.points > 0; }),
      notes: notes,
      trace: trace,
      scores: scores
    };
  }

  /* ── Money ──────────────────────────────────────────────── */

  function buildBudget(answers, config, pathKey) {
    var lines = [];
    var base = COSTS[config][pathKey] || COSTS[config].used;

    lines.push({ label: COST_LABELS[pathKey], low: base[0], high: base[1] });

    if (answers.position === 'drives') {
      lines.push({
        label: 'Hand controls, driver evaluation, and training',
        low: 3000, high: 12000,
        note: 'The evaluation runs a few hundred dollars and the controls are the rest. State vocational rehab covers this more often than any other line here.'
      });
    }

    if (answers.position === 'front' && config !== 'transfer_seat' && answers.transfer !== 'never' && answers.transfer !== 'assisted_hard') {
      lines.push({
        label: 'A rotating transfer seat up front',
        low: 8000, high: 12000,
        note: 'This is what actually puts your rider in the front passenger position. Ask for it by name when you get quotes.'
      });
    }

    if (answers.position === 'front' && config !== 'transfer_seat' && (answers.transfer === 'never' || answers.transfer === 'assisted_hard')) {
      lines.push({
        label: 'A front securement position',
        low: 1500, high: 4500,
        note: 'Riding up front in the chair means removing the front passenger seat and adding a securement system there. Not every conversion supports it, so confirm before you buy.'
      });
    }

    if (answers.riders === 'two_chairs') {
      lines.push({ label: 'A second wheelchair position', low: 1500, high: 4500 });
    }

    lines.push({
      label: 'Tax, title, registration, and the insurance bump',
      low: 1500, high: 4000,
      note: 'The part nobody budgets for. Tell your insurer the value of the conversion, because a standard policy will not cover a $25,000 ramp you never told them about.'
    });

    if (pathKey === 'new') {
      lines.push({ label: 'Manufacturer mobility rebate', low: -1000, high: -1000, credit: true });
    }

    var totalLow = lines.reduce(function (s, l) { return s + l.low; }, 0);
    var totalHigh = lines.reduce(function (s, l) { return s + l.high; }, 0);

    var contribution = CONTRIBUTION[answers.have] || 0;
    var goalLow = Math.max(0, totalLow - contribution);
    var goalHigh = Math.max(0, totalHigh - contribution);
    var suggested = roundTo(goalLow + (goalHigh - goalLow) * 0.25, 1000);

    /* Some families are already covered. Telling them to raise a big number
       anyway would be the fastest way to lose them. Say the true thing. */
    var tier = 'raise';
    if (goalHigh === 0) { tier = 'covered'; suggested = 0; }
    else if (goalLow === 0) { tier = 'cushion'; suggested = Math.max(suggested, 1000); }
    else { suggested = Math.max(suggested, 1000); }

    return {
      lines: lines,
      totalLow: totalLow,
      totalHigh: totalHigh,
      contribution: contribution,
      contributionLabel: CONTRIBUTION_LABEL[answers.have],
      goalLow: goalLow,
      goalHigh: goalHigh,
      suggested: suggested,
      tier: tier
    };
  }

  /* ── The plan ───────────────────────────────────────────── */

  function recommend(answers) {
    var relaxed = [];
    var evaluation = scoreConfigs(answers, relaxed);
    var ranked = rank(evaluation.scores, evaluation.blockers);
    var tradeoffs = [];

    /* Every option ruled out means two constraints are fighting. Relax the
       softest gate, tell the family exactly what had to give, and continue. */
    while (ranked.length === 0 && relaxed.length < RELAXABLE.length) {
      var next = RELAXABLE[relaxed.length];
      relaxed.push(next);
      if (RELAX_TRADEOFF[next]) tradeoffs.push(RELAX_TRADEOFF[next]);
      evaluation = scoreConfigs(answers, relaxed);
      ranked = rank(evaluation.scores, evaluation.blockers);
    }

    if (ranked.length === 0) {
      return {
        impossible: true,
        blockers: evaluation.blockers,
        notes: evaluation.notes,
        trace: evaluation.trace,
        answers: answers
      };
    }

    var winner = ranked[0];
    var runnerUp = ranked[1] || null;
    var pathResult = scorePath(answers, winner);
    var budget = buildBudget(answers, winner, pathResult.path.key);

    /* The runner-up card is only worth reading if it says what is different.
       Rank its reasons by how much more they favor it than the winner. */
    var runnerUpCard = null;
    if (runnerUp) {
      var winnerPoints = {};
      evaluation.reasons[winner].forEach(function (r) {
        winnerPoints[r.ruleId] = (winnerPoints[r.ruleId] || 0) + r.points;
      });
      var distinct = evaluation.reasons[runnerUp]
        .filter(function (r) { return r.points > 0; })
        .map(function (r) {
          return { text: r.text, ruleId: r.ruleId, edge: r.points - (winnerPoints[r.ruleId] || 0) };
        })
        /* Only reasons the winner earned nothing from. Anything else prints the
           same sentence twice on one page, which reads as filler no matter how
           the points worked out underneath. */
        .filter(function (r) { return r.edge >= 2 && !(winnerPoints[r.ruleId] > 0); })
        .sort(function (a, b) { return b.edge - a.edge; })
        .slice(0, 2);

      var runnerBudget = buildBudget(answers, runnerUp, COSTS[runnerUp][pathResult.path.key] ? pathResult.path.key : 'used');
      var delta = runnerBudget.totalLow - budget.totalLow;

      runnerUpCard = {
        key: runnerUp,
        config: CONFIGS[runnerUp],
        score: evaluation.scores[runnerUp],
        why: distinct,
        delta: delta,
        deltaText: Math.abs(delta) < 2000
          ? 'Costs about the same as our first pick.'
          : (delta > 0
              ? 'Runs roughly ' + money(delta) + ' more than our first pick.'
              : 'Runs roughly ' + money(Math.abs(delta)) + ' less than our first pick.')
      };
    }

    var ruledOut = ALL_CONFIGS
      .filter(function (key) { return evaluation.blockers[key].length > 0; })
      .map(function (key) {
        return { key: key, config: CONFIGS[key], reason: evaluation.blockers[key][0] };
      });

    var plan = {
      impossible: false,
      answers: answers,
      config: winner,
      configMeta: CONFIGS[winner],
      score: evaluation.scores[winner],
      why: evaluation.reasons[winner]
        .filter(function (r) { return r.points > 0; })
        .sort(function (a, b) { return b.points - a.points; }),
      againstIt: evaluation.reasons[winner].filter(function (r) { return r.points < 0; }),
      runnerUp: runnerUpCard,
      ruledOut: ruledOut,
      tradeoffs: tradeoffs,
      path: pathResult.path,
      pathWhy: pathResult.reasons,
      notes: evaluation.notes.concat(pathResult.notes),
      scores: evaluation.scores,
      pathScores: pathResult.scores,
      trace: { configs: evaluation.trace, paths: pathResult.trace },
      relaxed: relaxed
    };

    plan.budget = budget;
    plan.funding = FUNDING.filter(function (f) { return f.when(answers, plan); });
    plan.moves = NEXT_MOVES.filter(function (m) { return m.when(answers, plan); }).map(function (m) { return m.text; });

    return plan;
  }

  /* ── Answer labels, for the results page and the lead email ── */

  function labelFor(questionId, value) {
    var found = null;
    STEPS.forEach(function (step) {
      step.questions.forEach(function (q) {
        if (q.id !== questionId) return;
        q.options.forEach(function (o) { if (o.value === value) found = o.label; });
      });
    });
    return found || value;
  }

  function questionLabel(questionId) {
    var found = null;
    STEPS.forEach(function (step) {
      step.questions.forEach(function (q) { if (q.id === questionId) found = q.label; });
    });
    return found || questionId;
  }

  function summarize(answers) {
    var out = [];
    STEPS.forEach(function (step) {
      step.questions.forEach(function (q) {
        var v = answers[q.id];
        if (v === undefined || v === null || (Array.isArray(v) && !v.length)) return;
        var text = Array.isArray(v)
          ? v.map(function (x) { return labelFor(q.id, x); }).join(', ')
          : labelFor(q.id, v);
        out.push({ id: q.id, question: q.label, answer: text });
      });
    });
    return out;
  }

  return {
    STEPS: STEPS,
    CONFIGS: CONFIGS,
    RULES: RULES,
    PATH_RULES: PATH_RULES,
    COSTS: COSTS,
    recommend: recommend,
    summarize: summarize,
    labelFor: labelFor,
    questionLabel: questionLabel,
    money: money,
    range: range
  };
})();
