const MD = new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", month: "2-digit", day: "2-digit" });
const YMD = new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit" });
const DT = new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });

export const fmtMD = (d: Date) => MD.format(d).replace("/", "-");
export const fmtYMD = (d: Date) => YMD.format(d).replace(/\//g, "-");
export const fmtDT = (d: Date) => DT.format(d).replace(/\//g, "-");
