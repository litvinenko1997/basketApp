export function smsUrl(phone: string, text: string) {
  const ios =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  return 'sms:' + phone.replace(/[^\d+]/g, '') + (ios ? '&' : '?') + 'body=' + encodeURIComponent(text)
}
