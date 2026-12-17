function timestampFormat(timestamp) {
    return timestamp ? new Date(timestamp * 1000).toLocaleDateString('en-US', { dateStyle: 'medium' }) : null;
}

const formatDateTime = (isoString) => {
  return new Date(isoString).toLocaleString("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
	timeZone: "UTC"
  });
};

const formatLocalDateTime = (isoString) => {
  return new Date(isoString).toLocaleString("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}


const dateAndTimeStringsToDate = (dateString, timeString) => {
	const [year, month, day] = dateString.split('-').map(Number);
	const [hours, minutes] = timeString.split(':').map(Number);
	const minutesFromDayStart = hours * 60 + minutes;
	return new Date(Date.UTC(year, month - 1, day, hours, minutes));
}

const getLocalDateValue = (now = new Date()) => {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const getWeekRange = (date) => {
  const day = date.getUTCDay();
  const diff = (day -1 +7) % 7;

  const start = new Date(date);
  start.setUTCDate(start.getUTCDate() - diff);
  start.setUTCHours(0, 0, 0, 0);

  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 6);
  end.setUTCHours(23,59,59,0);
  return [start, end];
}

const formatWeekDate = (date) => {
 return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export { timestampFormat, formatDateTime, formatLocalDateTime, dateAndTimeStringsToDate, getLocalDateValue, getWeekRange, formatWeekDate }