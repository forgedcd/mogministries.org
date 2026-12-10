/* Course content: "God Is a Rewarder" — lecture by Frank Ortega.
   Block types: p, scripture, list, callout, h. Activity types: quiz, reflect, match, cards, prayer, checklist. */
window.MOG_COURSES = window.MOG_COURSES || {};
window.MOG_COURSES.rewarder = {
  id: 'rewarder',
  title: 'The Doctrine of God as Rewarder',
  subtitle: 'Faith, Atonement, and the Motivation of Prayer',
  series: 'Spiritual Formation & the Doctrine of God',
  instructor: 'Frank Ortega',
  code: 'RW',
  text: 'Hebrews 11:6',
  length: 'About 50 minutes · 10 sections',
  summary: 'Your picture of God determines your practice of prayer. Not your discipline, not your willpower, not your schedule. This course walks through Hebrews 11:6, breaks the picture of an angry God, and shows you a Father who rewards those who seek Him.',
  image: './assets/img/chapel-teaching-1600.webp',
  copyright: 'Scripture quotations marked NIV are taken from The Holy Bible, New International Version®, NIV®. Copyright © 1973, 1978, 1984, 2011 by Biblica, Inc.® Used by permission. All rights reserved worldwide.',
  sections: [
    {
      id: 's1',
      title: 'The Thesis of This Lecture',
      kicker: 'Introduction',
      minutes: 4,
      blocks: [
        { t: 'p', html: 'We are studying a single verse today, but we are studying it because it carries a whole doctrine inside it.' },
        { t: 'callout', html: 'Your picture of God determines your practice of prayer. Not your discipline, not your willpower, not your schedule &mdash; your picture of God.' },
        { t: 'p', html: 'If you believe God is angry, you will avoid Him. If you believe God is a rewarder, you will run to Him. Everything else in this course is unpacking that claim.' },
        { t: 'scripture', html: 'And without faith it is impossible to please God, because anyone who comes to him must believe that he exists and that he rewards those who earnestly seek him.', ref: 'Hebrews 11:6 (NIV)' },
        { t: 'p', html: 'Read that slowly. Notice it does not say faith is helpful. It says without faith it is <strong>impossible</strong> to please God. And then it tells us what that faith consists of &mdash; two beliefs, not one. We will spend the rest of this course on those two beliefs and on the barrier that keeps people from the second one.' }
      ],
      activity: {
        type: 'quiz',
        title: 'Check your understanding',
        questions: [
          { q: 'According to this lecture, what determines your practice of prayer?', options: ['Your discipline', 'Your willpower', 'Your schedule', 'Your picture of God'], answer: 3, explain: 'Not discipline, willpower, or schedule. Your picture of God.' },
          { q: 'What does Hebrews 11:6 say is impossible without faith?', options: ['Going to church', 'Pleasing God', 'Reading the Bible', 'Being forgiven by others'], answer: 1, explain: 'Without faith it is impossible to please God. Not just harder. Impossible.' },
          { q: 'How many beliefs does the verse say make up that faith?', options: ['One', 'Two', 'Three', 'Seven'], answer: 1, explain: 'Two beliefs: that He exists, and that He rewards those who earnestly seek Him.' }
        ]
      }
    },
    {
      id: 's2',
      title: 'Two Beliefs That Come First',
      kicker: 'Section 2',
      minutes: 5,
      blocks: [
        { t: 'p', html: 'The verse says that anyone who comes to God must believe two things. Catch the order. These beliefs are not the <em>result</em> of coming to God &mdash; they are the <strong>precondition</strong> of coming to God. Something has to be in a person before they ever move toward Him.' },
        { t: 'h', html: 'A. Belief that God exists' },
        { t: 'p', html: 'This is the floor, not the ceiling. It is possible to have a functional belief in God&rsquo;s existence and still never approach Him, because existence alone does not draw anyone. A God who exists but does not care is not a God you pray to.' },
        { t: 'h', html: 'B. Belief that God rewards those who earnestly seek Him' },
        { t: 'p', html: 'This is the belief that actually pulls a person in. The Greek here for &ldquo;earnestly seek&rdquo; is <span class="cx-greek">ἐκζητέω</span> <em>ekzēteō</em> (G1567) &mdash; it carries the sense of searching something out, a deliberate pursuit, not a casual glance. And the word for &ldquo;rewarder&rdquo; is <span class="cx-greek">μισθαποδότης</span> <em>misthapodotēs</em> (G3406) &mdash; literally, one who pays wages, who gives back.' },
        { t: 'callout', html: 'The verse is not describing a God who tolerates your seeking. It is describing a God who compensates it.' },
        { t: 'p', html: 'So the question this course puts to you is not &ldquo;do you believe in God?&rdquo; Most of you do. The question is: <strong>do you believe He is a rewarder?</strong> Because the first belief gets you to the door. The second belief gets you through it.' }
      ],
      activity: {
        type: 'quiz',
        title: 'Check your understanding',
        questions: [
          { q: 'Are these two beliefs the result of coming to God, or what comes before it?', options: ['The result of coming to God', 'The precondition of coming to God'], answer: 1, explain: 'They are the precondition. Something has to be in a person before they ever move toward Him.' },
          { q: 'Why is believing God exists not enough on its own?', options: ['Because existence alone does not draw anyone', 'Because nobody really believes it', 'Because it only matters on Sundays'], answer: 0, explain: 'A God who exists but does not care is not a God you pray to.' },
          { q: 'What does the Greek word ekzēteō (“earnestly seek”) carry the sense of?', options: ['A casual glance', 'Searching something out, a deliberate pursuit', 'Waiting quietly'], answer: 1, explain: 'It is a deliberate pursuit, not a casual glance.' },
          { q: 'The word misthapodotēs (“rewarder”) literally means…', options: ['One who judges', 'One who pays wages, who gives back', 'One who watches from far away'], answer: 1, explain: 'God is not tolerating your seeking. He compensates it.' }
        ]
      }
    },
    {
      id: 's3',
      title: 'A Wrong Picture of God',
      kicker: 'Case study',
      minutes: 7,
      blocks: [
        { t: 'p', html: 'I want to give you my own case study here, because it is the clearest way I know to show how a distorted image of God functions in a person&rsquo;s life.' },
        { t: 'p', html: 'For a long time, the picture in my head was this: Jesus standing in front of me holding a shield, and God the Father behind Him releasing fire out of His mouth. That was my visual for God&rsquo;s wrath. And in that picture, I was hiding behind Jesus while Jesus protected me from the Father.' },
        { t: 'p', html: 'Now examine what that image assumes. It assumes the Father is still angry. It assumes the cross was a <strong>shield</strong> that blocks wrath rather than a <strong>sacrifice</strong> that absorbs it. It assumes I am still under threat and Jesus is my body armor. If that is your picture, you will not approach God for relationship. You will approach Him only when you have no other option, and you will leave as fast as you can.' },
        { t: 'h', html: 'The correction' },
        { t: 'p', html: 'The New Testament teaches that God&rsquo;s wrath against sin was fully satisfied &mdash; poured out, completed &mdash; in the sacrifice of Jesus on the cross. The cross did not create a barrier between us and the Father. <strong>The cross removed the barrier.</strong> Paul makes this explicit in Romans 3.' },
        { t: 'scripture', html: 'God presented Christ as a sacrifice of atonement, through the shedding of his blood&mdash;to be received by faith. He did this to demonstrate his righteousness, because in his forbearance he had left the sins committed beforehand unpunished&mdash;he did it to demonstrate his righteousness at the present time, so as to be just and the one who justifies those who have faith in Jesus.', ref: 'Romans 3:25-26 (NIV)' },
        { t: 'callout', html: 'God&rsquo;s wrath is done. Not paused. Not deferred. Satisfied. There is no more wrath toward you.' },
        { t: 'p', html: 'Jesus is not standing between you and an angry Father. Jesus is the reason there is no wrath left to be shielded from. And when you see that, gratitude for Jesus stops being a church word and becomes a daily reality.' }
      ],
      activity: {
        type: 'quiz',
        title: 'Shield or sacrifice?',
        questions: [
          { q: 'In the wrong picture, what was the cross?', options: ['A sacrifice that absorbs wrath', 'A shield that blocks wrath'], answer: 1, explain: 'The wrong picture assumes the Father is still angry and Jesus is body armor.' },
          { q: 'According to the New Testament, what did the cross do to the barrier between us and the Father?', options: ['Created it', 'Made it thinner', 'Removed it'], answer: 2, explain: 'The cross did not create a barrier. The cross removed the barrier.' },
          { q: 'How does a person with the “shield” picture approach God?', options: ['Often, for relationship', 'Only when they have no other option, and they leave fast'], answer: 1, explain: 'A wrong picture keeps people out of relationship.' }
        ],
        reflect: [
          { id: 'picture', label: 'Be honest. What picture of God has been in your head? Describe it the way Frank described his.', required: true }
        ]
      }
    },
    {
      id: 's4',
      title: 'God Is a Rewarder',
      kicker: 'The doctrine',
      minutes: 5,
      blocks: [
        { t: 'p', html: 'When that wrong image broke in me, a different one took its place. I began to see God as a rewarder. And this is not sentimentality &mdash; it is the plain claim of the text.' },
        { t: 'p', html: 'Think about it from the human side first. You will not go to your father often if every visit is criticism. You will not go to your father often if every visit is correction, punishment, disappointment. But if you believe your father is going to reward you for showing up &mdash; for seeking him out, for being in relationship &mdash; your whole posture toward him changes. You come because you expect something good, not despite expecting something bad.' },
        { t: 'callout', html: 'Rewards produce joy. God is a God of joy. Joy follows reward the way heat follows fire &mdash; naturally, without manufacturing.' },
        { t: 'p', html: 'Jesus said He came to give life, and life more abundantly.' },
        { t: 'p', html: 'Observe this in the world around you. I have never seen a person lose everything and be naturally joyful. I have seen people lose everything and then work at joy, find joy, build joy. But I have seen people blessed, and joy was the automatic response. Same with sickness. I have never seen sickness produce natural joy. I have seen people say &ldquo;I rejoice in my suffering,&rdquo; and you can tell they are not rejoicing &mdash; they are performing.' },
        { t: 'p', html: 'The natural product of God&rsquo;s goodness is joy. That is a design feature, not an accident.' }
      ],
      activity: {
        type: 'quiz',
        title: 'Check your understanding',
        questions: [
          { q: 'Why would someone rarely visit their father?', options: ['Because every visit is criticism, correction, and disappointment', 'Because they live too far away', 'Because they are too busy'], answer: 0, explain: 'If every visit is correction and punishment, you stop going.' },
          { q: 'What do rewards naturally produce?', options: ['Pride', 'Fear', 'Joy'], answer: 2, explain: 'Joy follows reward the way heat follows fire.' },
          { q: 'According to the lecture, joy that comes from God’s goodness is…', options: ['Something you have to manufacture', 'A design feature, not an accident'], answer: 1, explain: 'The natural product of God’s goodness is joy.' }
        ],
        reflect: [
          { id: 'father', label: 'Think about your own father or the father figure in your life. How has that shaped the way you approach God?', required: false }
        ]
      }
    },
    {
      id: 's5',
      title: 'Every Instruction Has a Good Outcome',
      kicker: 'The evidence',
      minutes: 5,
      blocks: [
        { t: 'p', html: 'Here is the strongest argument I can give you for God being a rewarder &mdash; look at His instructions. Every one of them produces something good. This is not a list of arbitrary rules designed to restrict you. It is a list of outcomes.' },
        { t: 'list', items: [
          '<strong>Do not have sex before marriage.</strong> Follow it, and you avoid diseases and heartbreak that follow the alternative. That is a reward.',
          '<strong>Be a good steward of what you have.</strong> Follow it, and you do not end up in poverty.',
          '<strong>Put your hand to the plow. Work hard. Do not love sleep.</strong> Follow it, and you will have things in your life.',
          '<strong>Train up a child in the way he should go. Honor your mother and father.</strong> Follow it, and your relationships improve and the unforgiveness you carry from childhood shrinks.'
        ] },
        { t: 'p', html: 'I have been chewing on this for a week. Every instruction in this Book is a good thing producing a good outcome. That is what a rewarder does. He does not hand you commands to test your obedience. He hands you commands because He knows what produces life.' }
      ],
      activity: {
        type: 'match',
        title: 'Match each instruction to its reward',
        prompt: 'Tap an instruction, then tap the good outcome it produces.',
        pairs: [
          { a: 'Do not have sex before marriage', b: 'You avoid disease and heartbreak' },
          { a: 'Be a good steward of what you have', b: 'You do not end up in poverty' },
          { a: 'Put your hand to the plow and work hard', b: 'You will have things in your life' },
          { a: 'Honor your mother and father', b: 'Relationships improve and unforgiveness shrinks' }
        ]
      }
    },
    {
      id: 's6',
      title: 'What the Reward Looks Like',
      kicker: 'Section 6',
      minutes: 4,
      blocks: [
        { t: 'p', html: 'So what do you get when you come to God in prayer? The reward is not always money. Watch how it works:' },
        { t: 'list', items: [
          'If you are having a terrible day &mdash; you get rewarded with <strong>peace</strong>.',
          'If you are in struggles you cannot overcome &mdash; you get rewarded with <strong>comfort</strong>.',
          'If you need wisdom and understanding &mdash; you get rewarded with <strong>a God moment</strong>.'
        ] },
        { t: 'p', html: 'My best friend called me the other night. I had been praying for him through an intense situation. God showed up radically, and he called to tell me the story. That is the rewarder at work.' }
      ],
      activity: {
        type: 'quiz',
        title: 'Check your understanding',
        questions: [
          { q: 'You are having a terrible day and you come to God in prayer. What reward does the lecture name?', options: ['Money', 'Peace', 'A new job'], answer: 1, explain: 'A terrible day gets rewarded with peace.' },
          { q: 'You need wisdom and understanding. What do you get?', options: ['A God moment', 'Nothing until you earn it', 'A lecture'], answer: 0, explain: 'Wisdom and understanding come as a God moment.' }
        ],
        reflect: [
          { id: 'reward', label: 'Write about a time God rewarded you with peace, comfort, or a God moment.', required: true }
        ]
      }
    },
    {
      id: 's7',
      title: 'Breaking the Wrong Image',
      kicker: 'Application',
      minutes: 6,
      blocks: [
        { t: 'p', html: 'The wrong image of God is not a minor theological error. <strong>It is a prison.</strong> It keeps people out of prayer, out of the Word, out of relationship. It has to be broken, not managed.' },
        { t: 'h', html: 'Practice this week' },
        { t: 'p', html: 'Identify the picture of God you actually operate from &mdash; not the one you would say out loud, the one that governs your behavior. Then test it against Hebrews 11:6 and Romans 3:25-26. If your picture does not show a God who exists and rewards, your picture is not the God of the Bible.' }
      ],
      activity: {
        type: 'checklist',
        title: 'This week’s practice',
        items: [
          'I named the picture of God I actually operate from.',
          'I read Hebrews 11:6 and tested my picture against it.',
          'I read Romans 3:25-26 and tested my picture against it.'
        ],
        reflect: [
          { id: 'operating', label: 'The picture of God that actually governs my behavior is…', required: true },
          { id: 'discussion', label: 'Discussion question: If you believed God was a rewarder every time you opened your Bible, how would your week change?', required: true }
        ]
      }
    },
    {
      id: 's8',
      title: 'Closing Prayer',
      kicker: 'Pray',
      minutes: 4,
      blocks: [
        { t: 'p', html: 'Read this prayer out loud if you can. Make it yours.' },
        { t: 'prayer', html: 'Father, I thank You that unstoppable Christians believe You are a rewarder of those who earnestly seek You. Right now, I lift up every person in this room and ask for a tangible encounter in the mighty name of Jesus &mdash; one they do not have to believe only by faith, but one they can sense. Uproot every foul thought we have of You as Father, and replace it. Let us see You as a rewarder. Let us not feel condemnation when we come to prayer, as if You will shame us or guilt us. I command every mindset built on that lie to be broken now in Jesus&rsquo; name. Reveal to us who You really are, and show us how You see us &mdash; fearfully and wonderfully made, the righteousness of Christ, holy, pure, perfect. And I thank You that when we believe You are real and believe You are good, it will change how we approach You and how often. Make us people who pray without ceasing and eat the scroll, because we know that You are good. In Jesus&rsquo; name, amen.' }
      ],
      activity: {
        type: 'prayer',
        title: 'Pray it',
        button: 'Amen. I prayed this.',
        reflect: [
          { id: 'prayer', label: 'Your own prayer (optional). Tell God what you want Him to break in you.', required: false }
        ]
      }
    },
    {
      id: 's9',
      title: 'Key Terms',
      kicker: 'Word study',
      minutes: 3,
      blocks: [
        { t: 'p', html: 'Four words carry this whole lecture. Tap each card to flip it.' }
      ],
      activity: {
        type: 'cards',
        title: 'Flip all four cards',
        cards: [
          { front: 'earnestly seek', greek: 'ἐκζητέω · ekzēteō', strongs: 'G1567', back: 'To search out, pursue deliberately.' },
          { front: 'rewarder', greek: 'μισθαποδότης · misthapodotēs', strongs: 'G3406', back: 'One who pays wages, gives back.' },
          { front: 'wrath', greek: 'ὀργή · orgē', strongs: 'G3709', back: 'Settled opposition to sin, satisfied in Christ.' },
          { front: 'joy', greek: 'χαρά · chara', strongs: 'G5479', back: 'Gladness, the natural fruit of God’s goodness.' }
        ]
      }
    },
    {
      id: 's10',
      title: 'Final Assessment',
      kicker: 'Assessment',
      minutes: 10,
      blocks: [
        { t: 'p', html: 'This is a closed-book assessment. Answer each question in your own words from what you have learned. There are no trick questions. Your answers save to your coursework as you type, and submitting this section completes the course.' }
      ],
      activity: {
        type: 'reflect',
        closedBook: true,
        title: 'Assessment questions',
        reflect: [
          { id: 'q1', label: '1. According to Hebrews 11:6, what two beliefs must a person hold before coming to God? Why is belief in God’s existence alone insufficient?', required: true, min: 20 },
          { id: 'q2', label: '2. Explain the difference between the cross as a shield blocking wrath and the cross as a sacrifice absorbing wrath. What does each view produce in a believer’s prayer life?', required: true, min: 20 },
          { id: 'q3', label: '3. How does Romans 3:25-26 support the claim that God’s wrath is fully satisfied?', required: true, min: 20 },
          { id: 'q4', label: '4. Why does the lecture argue that joy is the natural product of reward rather than something manufactured?', required: true, min: 20 },
          { id: 'q5', label: '5. Pick three of God’s instructions and trace the good outcome each one produces. How does this function as evidence for God as rewarder?', required: true, min: 20 }
        ]
      }
    }
  ]
};
