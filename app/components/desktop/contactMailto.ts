export function createContactMailto(name: string, email: string, message: string) {
  const subject = encodeURIComponent(`[SAME STUDIO] ${name.replace(/[\r\n]+/g, " ")}`);
  const body = encodeURIComponent(`이름 ${name}\n이메일 ${email}\n\n${message}`);
  return `mailto:contact@samestudio.kr?subject=${subject}&body=${body}`;
}
