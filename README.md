# 5, 6, 7, 8

אפליקציה ללימוד כוריאוגרפיות היפ-הופ בבית: דמות תלת ממדית מלמדת ריקודים שלמים, שמינייה אחרי שמינייה, עם שירים מיוטיוב.

האתר הוא הקבצים שבתיקייה הראשית: `index.html` (המסכים), `app.js` (ההיגיון), `choreo.js` (בונה לכל שיר כוריאוגרפיה מלאה: פתיחה, בתים, פזמון שחוזר עם אותם צעדים וסיום), `dancer.js` (הדמות), `moves.json` ו-`r/` (ההקלטות של הרקדנים: 16 ריקודים של 64 ספירות ו-48 תנועות בסיס של 16 ספירות).

להכנה מחדש של הריקודים, הפונטים וספריית התלת ממד: `cd build && npm install && npm run build`.

להכנה מחדש של רשימת השירים המוכנים: `node build/songs.mjs <תיקייה של harmonixset>`. השירים הישראליים נמצאים ב-`build/israeli.json`, ואפשר להוסיף שם עוד. הקובץ `songs.json` מכיל רק שמות, מזהי סרטונים, זמני פעימות והמקום של כל בית ופזמון, בלי מוזיקה. בשיר שאין לו סימון, המקום של הפזמון הוא ניחוש עד שנוגעים ב"הפזמון מתחיל!" בזמן ההופעה.

כששיר לא נמצא ברשימה, הטלפון מקשיב לו דרך המיקרופון ומוצא את הקצב. הקול לא נשמר ולא נשלח.

## קרדיט

הקצב של השירים המוכנים: [The Harmonix Set](https://github.com/urinieto/harmonixset) (Nieto et al., ISMIR 2019), ברישיון MIT. הרישיון נמצא ב-`licenses/harmonixset.txt`.

התנועות מבוססות על [AIST++](https://google.github.io/aistplusplus_dataset/) של Google LLC, ברישיון [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), ועברו עיבוד (ניקוי תקלות הקלטה, החלקה, התאמה לדמות, חיבור קטעים לריקוד אחד, הצמדת כפות הרגליים לרצפה). המקור: AIST Dance Video Database (Tsuchida et al., ISMIR 2019) ו-AI Choreographer (Li et al., ICCV 2021).

הפונטים Karantina ו-Rubik הם ברישיון [SIL OFL 1.1](https://openfontlicense.org/), והספרייה three.js ברישיון MIT.
