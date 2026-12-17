
function getStartOfWeek(utcDate) {
  const d = new Date(utcDate); // copy date object to return it
  
  // Sunday - Saturday are 0 - 6
  const day = d.getUTCDay();
  
  // subtract some days depending on the day of the week (if sunday, subtract 6)
  const diff = (day - 1 + 7) % 7;
  
  // set the date for monday, also reset time at midnight
  d.setUTCDate(d.getUTCDate() - diff);
  d.setUTCHours(0, 0, 0, 0);
  
  return d; // return date
}

function addOneWeek(utcDate) {
	const d = new Date(utcDate);
	d.setUTCDate(d.getUTCDate() + 7); // add 7 days
	return d;
}

function changeDateWeek(utcDate, utcTargetWeek) {

	const targetWeekStart = getStartOfWeek(utcTargetWeek);

	// get day of week offset (0 = Monday, 1 = Tuesday, ... 6 = Sunday)
	const wantedDay = (utcDate.getUTCDay() + 6) % 7;

	// create a new date that is the same as the target week, but with the original time and original day of week
	const result = new Date(targetWeekStart);
	result.setUTCDate(targetWeekStart.getUTCDate() + wantedDay);  // Monday + wanted days
	result.setUTCHours(
		utcDate.getUTCHours(), utcDate.getUTCMinutes(), utcDate.getUTCSeconds(), utcDate.getUTCMilliseconds()
	);

	return result;
}

export { getStartOfWeek, addOneWeek, changeDateWeek }