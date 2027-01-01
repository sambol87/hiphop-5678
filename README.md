# 5, 6, 7, 8

אפליקציה ללימוד כוריאוגרפיות היפ-הופ בבית: דמות תלת ממדית מלמדת ריקודים שלמים, שמינייה אחרי שמינייה, עם שירים מיוטיוב.

האתר הוא הקבצים שבתיקייה הראשית: `index.html` (המסכים), `app.js` (ההיגיון), `dancer.js` (הדמות) ו-`r/` (הריקודים).

להכנה מחדש של הריקודים, הפונטים וספריית התלת ממד: `cd build && npm install && npm run build`.

להכנה מחדש של רשימת השירים המוכנים: `node build/songs.mjs <תיקייה של harmonixset>`. השירים הישראליים נמצאים ב-`build/israeli.json`, ואפשר להוסיף שם עוד. הקובץ `songs.json` מכיל רק שמות, מזהי סרטונים וזמני פעימות, בלי מוזיקה.

כששיר לא נמצא ברשימה, הטלפון מקשיב לו דרך המיקרופון ומוצא את הקצב. הקול לא נשמר ולא נשלח.

## קרדיט

הקצב של השירים המוכנים: [The Harmonix Set](https://github.com/urinieto/harmonixset) (Nieto et al., ISMIR 2019), ברישיון MIT. הרישיון נמצא ב-`licenses/harmonixset.txt`.

התנועות מבוססות על [AIST++](https://google.github.io/aistplusplus_dataset/) של Google LLC, ברישיון [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), ועברו עיבוד (החלקה, התאמה לדמות, הצמדת כפות הרגליים לרצפה). המקור: AIST Dance Video Database (Tsuchida et al., ISMIR 2019) ו-AI Choreographer (Li et al., ICCV 2021).

הפונטים Karantina ו-Rubik הם ברישיון [SIL OFL 1.1](https://openfontlicense.org/), והספרייה three.js ברישיון MIT.
