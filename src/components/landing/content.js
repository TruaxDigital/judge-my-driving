// Copy for the four landing pages. Rules for anything added here:
// facts need a source we can link, and no customer quotes until there are
// customers who said them.

const HOW_IT_WORKS = [
  { title: 'Stick it on', body: 'Peel and press it on the bumper or rear glass. It is vinyl, 15 by 3.75 inches.' },
  { title: 'Someone scans', body: 'Any phone camera opens the rating page. No app and no account for them, or for your driver.' },
  { title: 'You get the email', body: 'Stars, their comment, the time, and the rough location if they share it. Every rating also lands on your map.' },
];

const FAQ = {
  frequency: {
    q: 'How often will someone scan it?',
    a: 'We can\'t promise a number. It depends on miles, traffic, and how the car is driven. People tend to scan when something catches their eye, good or bad, so a quiet month is normal. If you decide it is not for you, ask for your money back within 30 days.',
  },
  safe: {
    q: 'Are people scanning while they drive?',
    a: 'They should not. The rating page tells people to pull over or have a passenger do it, and they confirm that before they send.',
  },
  fake: {
    q: 'What if someone leaves a fake or mean rating?',
    a: 'Each person can rate a car once an hour, and abusive comments are screened before you see them. Every rating carries a time, so you can compare it with where the car was. Look for patterns, not one bad day.',
  },
  privacy: {
    q: 'What does the person scanning find out?',
    a: 'Only the nickname you give the car. They never see your name, your email, or other ratings unless you make the profile public. Their rating is anonymous too.',
  },
  paint: {
    q: 'Will it hurt the paint?',
    a: 'It is a vinyl bumper sticker. Put it on clean glass or the bumper. To take it off, warm it with a hair dryer and peel slowly. If the paint is old or has been redone, use the glass.',
  },
  shipping: {
    q: 'When does it arrive?',
    a: 'After you pay, you confirm the design and address, and it goes to print. Printing and shipping usually takes 3 to 5 business days inside the United States.',
  },
  cancel: {
    q: 'What happens after a year?',
    a: 'Your plan renews at the same price until you cancel, which you can do in Settings. Scans stop reaching you when the plan ends.',
  },
};

export const LANDING = {
  everyone: {
    path: '/get-started',
    seo: {
      title: "How's My Driving Stickers With QR | Judge My Driving",
      description: 'A bumper sticker other drivers can scan to rate the driving. You get the rating by email. From $49 a year, shipping included, 30-day refund.',
    },
    audience: null,
    defaultDesign: 'tell_my_mom',
    defaultPlan: 'individual',
    hero: {
      title: "How do they drive when you're not in the car?",
      body: 'Put this on the bumper. Anyone behind them can scan it and leave a rating, and you get it by email the moment they send it.',
      cta: 'Choose your sticker',
    },
    demo: {
      driver: "Maya's Civic",
      place: 'Near Main St and 4th Ave',
      comments: ['Let me merge. Thank you!', 'Following way too close', 'Rolled through the stop sign'],
      cta: 'Get this for your driver',
    },
    why: {
      title: 'Location apps show where. This shows how.',
      paragraphs: [
        'A dot on a map can\'t tell you about the hard brake at the light or the kid who waved a neighbor through. The person in the next lane saw both.',
        'There is no GPS, no camera, and nothing on anyone\'s phone. The sticker sits in plain sight, and the driver knows it is there.',
      ],
      links: [
        { label: 'For parents of new drivers', href: '/student-drivers' },
        { label: 'For families of older drivers', href: '/senior-drivers' },
        { label: 'For work vehicles', href: '/fleet-drivers' },
      ],
    },
    founder: 'I built Judge My Driving because I wanted a simple, honest way to know how my kid was doing on the road, without installing an app on their phone or making them feel watched. A bumper sticker felt right. Anyone who sees them drive can leave feedback in seconds.',
    orderTitle: 'Make it yours',
    faq: [FAQ.frequency, FAQ.fake, FAQ.safe, FAQ.privacy, FAQ.shipping, FAQ.paint, FAQ.cancel],
  },

  teen: {
    path: '/student-drivers',
    seo: {
      title: 'New Driver Stickers That Report Back | Judge My Driving',
      description: 'A QR bumper sticker for teen and student drivers. Other drivers scan it, rate the driving, and you get an email. From $49 a year.',
    },
    audience: 'teen',
    defaultDesign: 'student_driver',
    defaultPlan: 'individual',
    hero: {
      title: 'They passed the test. You still hold your breath.',
      body: 'Location apps tell you where your teen is, not how they drive. This sticker lets the people around them tell you.',
      cta: 'Choose their sticker',
    },
    demo: {
      driver: "Maya's Civic",
      place: 'Near Lincoln High School',
      comments: ['Used the signal every time', 'Following way too close', 'On the phone at the light'],
      cta: 'Get this for your teen',
    },
    why: {
      title: 'The first years are the risky ones',
      paragraphs: [
        'Per mile driven, teens aged 16 to 19 are in fatal crashes at just over three times the rate of drivers 20 and older.',
        'You can\'t ride along forever. What you can do is have something specific to talk about at dinner. "Someone said you let them merge on Route 9" is a better opener than "How was the drive?"',
      ],
      source: { label: 'Insurance Institute for Highway Safety, Teenagers', href: 'https://www.iihs.org/topics/fatality-statistics/detail/teenagers' },
    },
    orderTitle: 'Let them pick the design',
    faq: [
      {
        q: 'Will my teen agree to it?',
        a: 'Ask them to choose the design. Tell them good ratings count too, and that you will see the same page they can see. A sticker they picked is more likely to stay on.',
      },
      {
        q: 'What if they take it off?',
        a: 'Then you have your answer, and a conversation to have. If it was damaged, a replacement with the same QR code is $19.',
      },
      FAQ.frequency, FAQ.fake, FAQ.safe,
      {
        q: 'Will it lower our insurance?',
        a: 'We can\'t promise that. Some insurers have their own programs for young drivers, so ask your agent what they accept.',
      },
      FAQ.shipping, FAQ.cancel,
    ],
  },

  senior: {
    path: '/senior-drivers',
    seo: {
      title: 'Driving Stickers for Aging Parents | Judge My Driving',
      description: 'See how a parent is driving without GPS or cameras. Other drivers scan the bumper sticker, and you get the rating by email. From $49 a year.',
    },
    audience: 'senior',
    defaultDesign: 'still_got_it',
    defaultPlan: 'individual',
    hero: {
      title: "Get a second opinion on Dad's driving",
      body: 'You ride with your parent a few times a year. Other drivers see them every week. This sticker gives those people a way to tell you.',
      cta: 'Choose a sticker',
    },
    demo: {
      driver: "Dad's Buick",
      place: 'Near Oak St and Elm Ave',
      comments: ['Patient and courteous', 'Drifting across the line', 'Very slow on the on-ramp'],
      cta: 'Get this for your parent',
    },
    why: {
      title: 'Facts make the hard talk easier',
      paragraphs: [
        'Fatal crash rates per mile start to climb at about age 70. Plenty of people drive well past that, and a birthday alone tells you nothing about your parent.',
        'Ratings give both of you something outside the family to look at. Sometimes that means a doctor\'s visit. Sometimes it means you can stop worrying.',
        'Ratings are one input. They can\'t tell you if someone is medically fit to drive.',
      ],
      source: { label: 'Insurance Institute for Highway Safety, Older drivers', href: 'https://www.iihs.org/topics/older-drivers' },
    },
    orderTitle: 'Pick one together',
    faq: [
      {
        q: 'Should I tell my parent about it?',
        a: 'Yes. It is their car, and the sticker works in plain sight. Show them the designs and let them choose. Many people would rather hear from a stranger than from their kids.',
      },
      {
        q: 'What if they say no?',
        a: 'Then don\'t put it on. Try asking them to use it for a month and look at the ratings with you. If you are worried about their safety now, talk to their doctor.',
      },
      {
        q: 'Do the designs call them old?',
        a: 'No. They say things like "Still Got It?" and "Experienced Driver." You can also use any of the other designs.',
      },
      FAQ.frequency, FAQ.fake, FAQ.privacy, FAQ.shipping, FAQ.cancel,
    ],
  },

  fleet: {
    path: '/fleet-drivers',
    seo: {
      title: "How's My Driving Stickers for Fleets | Judge My Driving",
      description: 'QR stickers for work trucks. The public rates the driving, you get alerts, a driver leaderboard, and a safety log. $999 a year for 10 vehicles.',
    },
    fleet: true,
    vehicle: 'van',
    audience: 'fleet',
    defaultDesign: 'company_vehicle',
    defaultPlan: 'starter_fleet',
    hero: {
      title: 'Your name is on the truck. Who tells you how it drives?',
      body: 'An 800 number asks people to make a call. This asks them to point a phone. Ratings, comments, and safety concerns go straight to your dashboard.',
      cta: 'See fleet plans',
    },
    demo: {
      driver: 'Truck 12',
      place: 'Near Route 9 and Mill Rd',
      comments: ['Courteous, gave me room', 'Speeding in a school zone', 'Blocked the driveway'],
      cta: 'Get this for your fleet',
    },
    why: {
      title: 'The complaint you never hear about',
      paragraphs: [
        'When a driver cuts someone off, that person may never call you. They remember the name on the door. A sticker gives them somewhere to say it, and gives you the chance to fix it first.',
        'It gives your good drivers a record too. The leaderboard shows who is earning five stars.',
        'Professional Fleet adds corrective action tracking and a PDF safety report you can hand to your broker at renewal. We can\'t promise a lower premium. That is up to your insurer.',
      ],
    },
    orderTitle: 'Order for your fleet',
    faq: [
      {
        q: 'We already have GPS or dash cams. Why add this?',
        a: 'Those record speed, location, and video. This records what people outside the truck thought. It works alongside them or alone, with nothing to install.',
      },
      {
        q: 'What do drivers think of it?',
        a: 'Tell them before the stickers go on, and share the good ratings as well as the bad. Check your state\'s employment rules if you plan to use ratings in reviews.',
      },
      {
        q: 'What if we have more than 25 vehicles?',
        a: 'Add vehicles for $79 a year each on Professional Fleet, or $89 on Starter Fleet. For 50 or more, use the form and we will quote it.',
      },
      FAQ.frequency, FAQ.fake, FAQ.safe, FAQ.shipping, FAQ.cancel,
    ],
  },
};

export { HOW_IT_WORKS };
