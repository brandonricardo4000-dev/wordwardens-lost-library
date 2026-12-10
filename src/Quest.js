export const GUARDIANS=[
 {id:'fear',name:'THE IRON WARDEN',lie:'FEAR',model:'fear',x:28,z:-23,color:'#d17a69',kicker:'TRIAL OF COURAGE',story:'The mine entrance shakes as the Iron Warden steps into the light. He feeds on the thought that you are alone. The miner’s journal points you toward Paul’s words to Timothy.',type:'sequence',prompt:'Paul names three gifts that answer fear. Restore them in the order they appear.',words:['of power','and of love','and of a sound mind'],answer:['of power','and of love','and of a sound mind'],hint:'The verse begins “For God hath not given us the spirit of fear; but…”',verse:'For God hath not given us the spirit of fear; but of power, and of love, and of a sound mind.',ref:'2 TIMOTHY 1:7 · KJV',lesson:'Courage is not pretending danger is absent. Scripture anchors courage in God’s gifts: power, love and a sound mind.'},
 {id:'deceit',name:'THE WHISPERER',lie:'DECEIT',model:'deceit',x:-39,z:-28,color:'#79b9a8',kicker:'TRIAL OF DISCERNMENT',story:'In the grove, the Whisperer speaks with a familiar voice. Mira’s note warns that not every confident voice tells the truth. Find the passage that instructs believers to test what they hear.',type:'reference',prompt:'Which reference contains the instruction, “Beloved, believe not every spirit, but try the spirits whether they are of God”?',choices:['1 John 4:1','James 1:5','Romans 8:28','Proverbs 3:5'],answer:'1 John 4:1',hint:'The passage begins with “Beloved” and is in John’s first letter.',verse:'Beloved, believe not every spirit, but try the spirits whether they are of God.',ref:'1 JOHN 4:1 · KJV',lesson:'Discernment is not suspicion of everyone. It is the careful practice of testing claims against God’s revealed truth.'},
 {id:'pride',name:'THE GOLDEN SENTINEL',lie:'PRIDE',model:'pride',x:-34,z:-5,color:'#d6b66f',kicker:'TRIAL OF HUMILITY',story:'The Golden Sentinel guards the windmill fields. His boast is carved into the millstone. The miller’s note reminds you that the Kingdom reverses the logic of self-exaltation.',type:'unscramble',prompt:'Rebuild the central clause from James. Select the words in the correct order.',words:['the proud','God','resisteth'],answer:['God','resisteth','the proud'],hint:'The sentence begins with the One who opposes arrogance.',verse:'God resisteth the proud, but giveth grace unto the humble.',ref:'JAMES 4:6 · KJV',lesson:'Humility is not self-hatred. It is an honest posture before God that makes room to receive grace.'},
 {id:'despair',name:'THE ASHEN SCRIBE',lie:'DESPAIR',model:'despair',x:-49,z:36,color:'#8fb6ce',kicker:'TRIAL OF HOPE',story:'The Scribe waits among the monastery’s silent cloisters. A tablet speaks of God’s presence in the darkest valley. Complete the line the Scribe has tried to erase.',type:'fill',prompt:'Complete the Scripture: “Yea, though I walk through the valley of the shadow of death, I will fear no ____.”',choices:['evil','night','enemy','sorrow'],answer:'evil',hint:'The missing word follows the word “no” and appears in Psalm 23:4.',verse:'Yea, though I walk through the valley of the shadow of death, I will fear no evil: for thou art with me.',ref:'PSALM 23:4 · KJV',lesson:'The promise is not that the valley disappears. It is that the Shepherd is present within it.'}
];
export const FINAL_TRIAL={
 id:'hollow',name:'THE HOLLOW KING',kicker:'THE LAST ECHO',story:'The Hollow King raises his blade. Four seals glow behind you, but he knows the verses you learned. Recall the Word—not merely to win, but to understand what it means.',type:'review',prompt:'The last trial revisits the truths you recovered. Three answers must be right.',questions:[
  {q:'Which gift stands opposite the spirit of fear?',choices:['Power, love and a sound mind','Fame, wealth and strength','Silence, anger and pride'],answer:'Power, love and a sound mind'},
  {q:'What does 1 John 4:1 tell believers to do?',choices:['Test the spirits','Trust every voice','Avoid all questions'],answer:'Test the spirits'},
  {q:'What does the Shepherd promise in Psalm 23:4?',choices:['His presence in the valley','A life without valleys','A path without difficulty'],answer:'His presence in the valley'}
 ],verse:'Thy word is a lamp unto my feet, and a light unto my path.',ref:'PSALM 119:105 · KJV',lesson:'The Word is not a shortcut around every valley. It is light for the next faithful step.'};

// Curated encounter pools; three varied questions are selected for each guardian trial.
export const GUARDIAN_QUESTION_POOLS = {
  "fear": [
    {
      "q": "According to 2 Timothy 1:7, what has God given instead of the spirit of fear?",
      "choices": [
        "Power, love and a sound mind",
        "Wealth, status and influence",
        "Anger, force and control"
      ],
      "answer": "Power, love and a sound mind",
      "explanation": "Paul names power, love and a sound mind."
    },
    {
      "q": "When Jesus calmed the storm, what did He ask His disciples?",
      "choices": [
        "Where is your faith?",
        "Why have you built this boat?",
        "Who is the greatest?"
      ],
      "answer": "Where is your faith?",
      "explanation": "Luke 8:25 records Jesus questioning their faith after calming the storm."
    },
    {
      "q": "Which Psalm describes the Lord as a refuge and strength, a very present help in trouble?",
      "choices": [
        "Psalm 46:1",
        "Psalm 1:1",
        "Psalm 150:6"
      ],
      "answer": "Psalm 46:1",
      "explanation": "Psalm 46:1 presents God as refuge and strength."
    },
    {
      "q": "What does Isaiah 41:10 tell God's people not to do?",
      "choices": [
        "Fear, because God is with them",
        "Study the Scriptures",
        "Help their neighbours"
      ],
      "answer": "Fear, because God promises His presence and help.",
      "explanation": "Isaiah 41:10 grounds courage in God's presence and support."
    }
  ],
  "deceit": [
    {
      "q": "What instruction does 1 John 4:1 give?",
      "choices": [
        "Test the spirits",
        "Believe every voice",
        "Follow popular opinion"
      ],
      "answer": "Test the spirits",
      "explanation": "Believers are told to test the spirits rather than accept every claim."
    },
    {
      "q": "Why did the Bereans examine the Scriptures daily?",
      "choices": [
        "To see whether Paul's teaching was true",
        "To avoid listening to anyone",
        "To replace the prophets"
      ],
      "answer": "To see whether Paul's teaching was true",
      "explanation": "Acts 17:11 commends their examination of Scripture."
    },
    {
      "q": "According to John 17:17, what is truth?",
      "choices": [
        "God's word",
        "Human tradition",
        "Public opinion"
      ],
      "answer": "God's word",
      "explanation": "Jesus says, 'thy word is truth'."
    },
    {
      "q": "What should guide the interpretation of a biblical teaching?",
      "choices": [
        "The wider context of Scripture",
        "A single phrase removed from context",
        "The speaker's confidence"
      ],
      "answer": "The wider context of Scripture",
      "explanation": "Careful interpretation considers context and the whole biblical witness."
    }
  ],
  "pride": [
    {
      "q": "According to James 4:6, what does God give to the humble?",
      "choices": [
        "Grace",
        "Fame",
        "Earthly power"
      ],
      "answer": "Grace",
      "explanation": "James contrasts God's resistance to pride with grace given to the humble."
    },
    {
      "q": "In Philippians 2:5–8, whose attitude are believers urged to have?",
      "choices": [
        "The attitude of Christ Jesus",
        "The attitude of Caesar",
        "The attitude of the Pharisee in Luke 18"
      ],
      "answer": "The attitude of Christ Jesus",
      "explanation": "Paul points to Christ's humility and self-giving."
    },
    {
      "q": "In Luke 18:14, which person went home justified?",
      "choices": [
        "The humble tax collector",
        "The self-congratulating Pharisee",
        "Neither person"
      ],
      "answer": "The humble tax collector",
      "explanation": "Jesus teaches that the one who humbles himself will be exalted."
    },
    {
      "q": "What does Proverbs 16:18 warn comes before destruction?",
      "choices": [
        "Pride",
        "Patience",
        "Wisdom"
      ],
      "answer": "Pride",
      "explanation": "The proverb warns that pride precedes destruction."
    }
  ],
  "despair": [
    {
      "q": "In Psalm 23:4, what gives David courage in the darkest valley?",
      "choices": [
        "God's presence",
        "His own strength alone",
        "The absence of danger"
      ],
      "answer": "God's presence",
      "explanation": "David says, 'for thou art with me'."
    },
    {
      "q": "According to 1 Thessalonians 4:16–17, what hope is given concerning believers who have died in Christ?",
      "choices": [
        "They will be raised when Christ returns",
        "They are forgotten",
        "The resurrection has already passed"
      ],
      "answer": "They will be raised when Christ returns",
      "explanation": "Paul describes the resurrection of the dead in Christ at the Lord's coming."
    },
    {
      "q": "What does John 11:25 identify Jesus as?",
      "choices": [
        "The resurrection and the life",
        "A teacher with no authority over death",
        "A political ruler"
      ],
      "answer": "The resurrection and the life",
      "explanation": "Jesus identifies Himself as the resurrection and the life."
    },
    {
      "q": "According to Revelation 21:4, what will God ultimately do?",
      "choices": [
        "Wipe away every tear; death and sorrow will end",
        "Make suffering eternal",
        "Remove the promise of resurrection"
      ],
      "answer": "Wipe away every tear; death and sorrow will end",
      "explanation": "The promise points to God's final restoration."
    }
  ]
};
