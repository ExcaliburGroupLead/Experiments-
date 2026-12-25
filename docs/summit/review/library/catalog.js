// Review-only copies. These names and sample rules never enter the product catalog.
const categories = {
  Fitness: ['trail', '#b6e77c'],
  Wellbeing: ['leaf', '#8ad5c3'],
  Lifestyle: ['meal', '#e5bd88'],
  Learning: ['book', '#b5b3ec'],
  Finance: ['coin', '#e1ce75'],
  Originals: ['peak', '#d0d7ba'],
};
function template(name, category, days, tasks, rest, win, miss = 'Continue and keep the missed requirement visible.') {
  return {name, category, days, tasks:tasks.map(([action,target,frequency])=>({action,target,frequency})),rest,win,miss,optional:''};
}
const templates = [
  template('Walk 28','Fitness',28,[['Walk','20 minutes','5 distinct days per 7-day block']],'Choose the other two days in each block.','Meet the walking quota in all four blocks.'),
  template('Strength 12','Fitness',28,[['Strength session','1 session','3 selected days per week']],'Recovery between selected days.','Complete all 12 planned sessions.'),
  template('Move Better','Fitness',30,[['Stretch or practice mobility','10 minutes','25 distinct days']],'Choose five days off.','Reach 25 qualifying days within 30 days.'),
  template('First 5K','Fitness',63,[['Follow your walk/run plan','1 planned session','3 sessions per week']],'Recovery between sessions.','Finish the 27 planned sessions. The final 5K is optional.'),
  template('Mindful 14','Wellbeing',14,[['Mindfulness practice','5–10 minutes','12 distinct days']],'Choose two days off.','Practice on 12 of 14 days. A reflection is optional.'),
  template('Reflect 30','Wellbeing',30,[['Write a journal entry','1 entry','25 distinct days']],'Choose five days off.','Record an entry on 25 of 30 days.'),
  template('Sleep Reset','Wellbeing',14,[['Follow your chosen bedtime and wake window','1 check-in','12 distinct days']],'Choose two days off.','Follow the chosen window on 12 of 14 days.'),
  template('Cook at Home','Lifestyle',28,[['Prepare a meal at home','1 meal','At least 3 meals per week']],'Plan meals around your week.','Prepare at least three meals in each of four weeks.'),
  template('Read 30','Learning',30,[['Read','10 pages','25 distinct days']],'Choose five days off.','Read at least ten pages on 25 of 30 days.'),
  template('Focus 14','Learning',14,[['Work on your chosen project','25 minutes','5 focus blocks per week']],'Distribute the blocks across each week.','Finish five blocks in each of two weeks.'),
  template('Digital Reset','Learning',14,[['Take a screen-free break','1 hour','12 distinct days']],'Allow work and accessibility exceptions.','Protect an hour on 12 of 14 days.'),
  template('No-Spend 30','Finance',30,[['Avoid your chosen discretionary purchases','1 check-in','25 distinct days']],'Essential expenses are exempt.','Log 25 qualifying days within 30 days.'),
  template('75 Hard','Originals',75,[
    ['Follow your diet','No cheat meals or alcohol','Daily'],['Workout','45 minutes','Daily'],['Outdoor workout','45 minutes','Daily'],
    ['Drink plain water','128 oz','Daily'],['Read nonfiction or self-improvement','10 pages','Daily'],['Progress photo','1 photo','Daily']
  ],'All six tasks are required every day.','Complete all six daily requirements for 75 consecutive days.','A missed required task calls for a restart at day one.'),
  template('75 Soft','Originals',75,[
    ['Eat well','Alcohol only on social occasions','Daily'],['Workout','45 minutes','Daily, with one allowed rest per week'],
    ['Drink water','3 liters','Daily'],['Read','10 pages','Daily']
  ],'One workout rest day per week.','Meet the daily requirements across 75 days, including permitted workout rest.','Continue after a miss. Missed days stay visible and streaks restart.')
];
