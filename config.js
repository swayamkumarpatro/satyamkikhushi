/* Everything you'd want to change is in this file.
   Leave a value as '' until you know it: the page then says "coming soon"
   (or hides that part) and never shows an invented detail. */
window.INVITE = {
  /* The card's names lead everywhere; the home names appear once, fondly. The crest uses the first letters. */
  groom: 'Manas',
  bride: 'Sushree Rani',
  fondly: 'Fondly, Satyam & Khusi',
  groomFull: 'Manas (Satyam)',
  groomParents: 'Eldest son of Smt. K. Sangita Patro & Sri K. Manoj Kumar Patro',
  brideFull: 'Sushree Rani (Khusi)',
  brideParents: 'Eldest daughter of Smt. Jhuna Kumari Patro & Sri J. Lalit Kumar Patro of Balliguda',
  hashtag: '#SatyamkiKhusi',
  crestRim: 'MANAS ✦ SUSHREE RANI ✦ 26 JANUARY 2027 ✦ ', // runs round the gold crest
  city: 'Berhampur',
  dateLine: 'Tuesday, 26 January 2027',
  weddingStart: '2027-01-26T17:05:00+05:30', // the countdown runs to this moment
  countdownTo: 'until the Minkadharana, 5:05 PM',
  utcOffset: '+05:30', // India time
  rsvpBy: '',          // e.g. '2027-01-15'
  rsvpPhone: '+91 70084 63900',       // WhatsApp number for replies, e.g. '+91 98765 43210'
  venue: { name: 'Green Courtyard', address: 'Haridakhandi Square, Berhampur', mapUrl: 'https://maps.app.goo.gl/efq6zvUegHvV2XyK8' },
  /* As printed on the back of the card. The flat number is left off this page on purpose. */
  contacts: [{ name: 'Smt. K. Sangita Patro & Sri K. Manoj Kumar Patro', role: 'Hill Patna, Berhampur', phones: ['+91 94371 60917', '+91 94393 57222', '+91 70084 63900'] }],
  /* Songs change as guests walk: the old one fades as soon as they move on. A door plays the song named
     in its `song`; everywhere else plays `khushi`. */
  songs: { khushi: 'audio/khushiyan.mp3', baraat: 'audio/baraat.mp3', mehndi: 'audio/mehndi.mp3', rab: 'audio/rab.mp3' },

  opening: {
    line: 'Sab khushi dhoondte hain. Satyam ko mil gayi.',
    meaning: 'Everyone looks for happiness. Satyam found his.',
    cue: 'Tap to open the haveli', // the song starts with this tap: browsers allow no sound before one
  },

  /* The formal invitation, worded as on the printed card. */
  letter: {
    blessings: ['ॐ श्री गणेशाय नमः', 'Aum Sri Sairam'],
    portraits: [
      { src: 'photos/groom.webp', alt: 'Manas, laughing' },
      { src: 'photos/bride.webp', alt: 'Sushree Rani in a red saree and gold jewellery' },
    ],
    photo: { src: 'img/ganesha.webp', alt: 'A garlanded idol of Lord Ganesha' },
    ask: 'You are cordially invited to the wedding ceremony of our grandson',
    weds: 'weds',
    saveDate: 'Save our date',
    grace: 'Kindly grace the occasion and bless the newly weds.',
    hostsTitle: 'Awaiting you',
    hosts: ['Smt. K. Kasturi Patro', 'Sri K. Tatwa Bardhan Patro'],
    complimentsTitle: 'With best compliments from',
    compliments: 'Sairaj Patro, Patro family, friends & relatives',
  },

  /* The five doors, in walking order. The first is the ring ceremony; the rest
     are the wedding day itself, from morning light to golden hour.
     gate:   rose | lotus | peacock | green | cream (the painted doorway)
     behind: one or two pictures or .mp4 clips seen when the doors open. `focus` is the point to keep in view;
             `show` is how much of the first picture's height a wide screen must show (for tall photos: 0.6 keeps faces and hands)
     prints: photos hung in the courtyard before the door
     powder: the colour that bursts out as the doors open
     date/start/end: 'YYYY-MM-DD' and 'HH:MM', or '' */
  doors: [
    {
      id: 'ring', gate: 'lotus', knock: 'Pehla darwaza', khushi: 'Vaade ki khushi',
      hindi: 'सगाई', name: 'The ring', tease: 'It began with two hands.',
      line: 'A ring, a promise, and a lifetime ahead.',
      done: 'Already happened, and we’re still smiling',
      explain: 'The ring ceremony, where it all became official. The rest of the doors are for you.',
      behind: [{ src: 'photos/ring-exchange.webp', focus: [0.5, 0.52], show: 0.6, alt: 'Satyam slips a ring onto Khusi’s finger, both smiling at each other' }],
      powder: '#ffe9b8', prints: [], date: '', start: '', end: '',
    },
    {
      id: 'procession', song: 'baraat', gate: 'cream', knock: 'Doosra darwaza', khushi: 'Aane ki khushi',
      hindi: 'बारात', name: 'Procession', tease: 'Subah subah, dhol ke saath.',
      line: 'Baraat aa rahi hai! Alarm lagao, dhol uthao.',
      behind: [{ src: 'video/dhol.mp4', poster: 'video/dhol.jpg', focus: [0.44, 0.5], alt: 'A drummer playing a dhol' }],
      powder: '#ffb735',
      prints: [
        { src: 'photos/holding.webp', alt: 'Satyam holding Khusi’s hands on stage' },
        { src: 'photos/cake.webp', alt: 'Khusi and Satyam cutting their engagement cake' },
      ],
      explain: 'The groom sets off with his family and friends, dancing all the way.',
      date: '2027-01-26', start: '07:30', end: '09:30',
    },
    {
      id: 'batabarana', song: 'mehndi', gate: 'green', knock: 'Teesra darwaza', khushi: 'Swagat ki khushi',
      hindi: 'स्वागत', name: 'Batabarana', tease: 'The lamps are lit, the thali is ready.',
      line: 'Phool, deep aur dher saara pyaar. Welcome him like you mean it.',
      behind: [{ src: 'img/diyas-tray.webp', focus: [0.45, 0.5], alt: 'A brass tray of lit diyas and flower petals' }],
      powder: '#f6dca0',
      prints: [
        { src: 'photos/namaste.webp', alt: 'Satyam and Khusi greeting everyone with folded hands' },
        { src: 'photos/together.webp', alt: 'Khusi and Satyam standing hand in hand' },
      ],
      explain: 'The groom and his procession are received with lamps, flowers and blessings.',
      date: '2027-01-26', start: '10:30', end: '12:00',
    },
    {
      id: 'lunch', song: 'baraat', gate: 'peacock', knock: 'Chautha darwaza', khushi: 'Saath baithne ki khushi',
      hindi: 'प्रीतिभोज', name: 'Reception & lunch', tease: 'You can smell the jalebi from here.',
      line: 'Khana, gaana, aur ek aur jalebi. Diet kal se.',
      behind: [
        { src: 'video/thali.mp4', poster: 'video/thali.jpg', focus: [0.68, 0.6], alt: 'Biryani being served onto a full thali, with copper cups and little lit diyas' },
        { src: 'video/stage.mp4', poster: 'video/stage.jpg', focus: [0.48, 0.56], alt: 'A reception stage covered in red roses, with gold chairs' },
      ],
      powder: '#cdb2ee',
      prints: [
        { src: 'photos/throne.webp', alt: 'Khusi seated on a white and silver sofa, Satyam standing beside her' },
        { src: 'photos/sparklers.webp', alt: 'Satyam and Khusi, hands raised together, laughing between showers of sparks' },
      ],
      explain: 'Lunch is served from 12:30 PM onwards. Come hungry, stay for the photos.',
      onwards: true,
      date: '2027-01-26', start: '12:30', end: '16:30',
    },
    {
      id: 'minkadharana', song: 'rab', gate: 'rose', knock: 'Paanchva darwaza', khushi: 'Saath chalne ki khushi',
      hindi: 'शुभ विवाह', name: 'Minkadharana', tease: 'Bas yahi pal. This is the moment.',
      line: '5:05, not a minute later. Two families, one blessing, forever.',
      behind: [{ src: 'img/mangalsutra.webp', focus: [0.46, 0.42], show: 0.7, alt: 'The mangalsutra, gold beads on a turmeric thread, resting in the couple’s joined hands' }],
      powder: '#ffc37a',
      prints: [
        { src: 'photos/roses.webp', alt: 'Khusi and Satyam back to back, Khusi holding red roses' },
        { src: 'photos/laughing.webp', alt: 'Satyam holding Khusi’s hand as they both laugh' },
      ],
      explain: 'The mangalsutra is tied, and two families become one. Please be seated a little before 5:05 PM.',
      date: '2027-01-26', start: '17:05', end: '18:30',
    },
  ],

  /* Photo two halves of the clasped hands are cut from, in the first courtyard. */
  hands: { src: 'photos/joined.webp', alt: 'Khusi’s hennaed hand in Satyam’s, both wearing their rings' },

  /* Silk hangings in the painted corridor at the end. */
  corridor: {
    banners: ['photos/saree.webp', 'photos/roses.webp', 'photos/laughing.webp', 'photos/holding.webp'],
    first: { title: 'Paanch darwaze, paanch khushiyan.', text: 'Five doors, five joys. But one is still missing.' },
    last: { title: 'Aakhri khushi? Aap.', text: 'The last one is you. The haveli isn’t full until you’re in it.', photo: { src: 'photos/namaste.webp', alt: 'Satyam and Khusi welcoming you with folded hands' } },
  },

  album: [
    { src: 'photos/sparklers.webp', w: 1800, h: 1200, alt: 'Satyam and Khusi, hands raised together, laughing between showers of sparks', caption: 'Sparks flew. Literally.' },
    { src: 'photos/ring-exchange.webp', w: 1066, h: 1599, alt: 'Satyam slips a ring onto Khusi’s finger', caption: 'The exact second' },
    { src: 'photos/saree.webp', w: 960, h: 1280, alt: 'Khusi smiling in a red saree, hands covered in mehndi', caption: 'Laal rang, Khusi ke sang' },
    { src: 'photos/lean.webp', w: 466, h: 312, alt: 'Khusi and Satyam sitting close together on the sofa', caption: 'Nobody else in the room' },
    { src: 'photos/roses.webp', w: 793, h: 792, alt: 'Back to back, Khusi holding red roses', caption: 'Back to back, side by side' },
    { src: 'photos/clasp.webp', w: 1600, h: 1066, alt: 'Khusi’s hennaed hand in Satyam’s, both wearing their rings', caption: 'Haath mein haath' },
    { src: 'photos/cake.webp', w: 810, h: 1080, alt: 'Cutting the engagement cake', caption: 'Meetha pehle' },
    { src: 'photos/rings.webp', w: 665, h: 231, alt: 'Two rings in a hennaed palm', caption: 'Two rings, one palm' },
    { src: 'photos/laughing.webp', w: 700, h: 810, alt: 'Both laughing as Satyam holds Khusi’s hand', caption: 'Hansi, caught on camera' },
    { src: 'photos/namaste.webp', w: 1600, h: 1066, alt: 'Satyam and Khusi greeting everyone with folded hands', caption: 'Namaste, from both of us' },
    { src: 'photos/together.webp', w: 915, h: 1220, alt: 'Standing hand in hand', caption: 'Bas, hum dono' },
    { src: 'photos/holding.webp', w: 720, h: 1080, alt: 'Satyam holding Khusi’s hands on stage', caption: 'Not letting go' },
  ],

  finale: { src: 'photos/sparklers.webp', alt: 'Satyam and Khusi, hands raised together, laughing between showers of sparks' },
  /* The reply form, and what the pass says for a yes and for a no. */
  rsvp: {
    yesTitle: 'Khaas mehmaan',
    yesLine: 'Dance floor par jagah pakki',
    awayTitle: 'Dil se saath',
    awayLine: 'Far from the haveli, close to our hearts',
    blessings: ['Sada khush raho!', 'Jodi salamat rahe!', 'Kisi ki nazar na lage!', 'Party kab hai?'],
  },
  signoff: 'Aapke aagman ki pratiksha mein',
  share: 'Manas & Sushree Rani (our Satyam & Khusi) are getting married on 26 January 2027 in Berhampur, and you’re the last khushi on the list. Open the haveli:',
};
