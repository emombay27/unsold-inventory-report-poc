
/**
 * Reformats the date and time into an ISO compliant string
 * @param dateString the date string in the format of MM/DD
 * @param time the time formated in HH:MM:SS
 */
export function reformatDate(dateString: string, time: string| null ): string {
    const currentYear = (new Date()).getFullYear()
    let splitDate = dateString.split('/')
    let date: Date
    if(time) {
        date = new Date(Date.parse(`${currentYear}-${splitDate[0]}-${splitDate[1]} ${time} PDT`))
    } else {
        date =  new Date(`${currentYear}-${splitDate[0]}-${splitDate[1]}`)
    }
    return date.toISOString()
}