const SITE_URL = "https://www.thevibe.red";

export function renderBrandedEmail({ preheader, eyebrow, title, content }) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="x-apple-disable-message-reformatting">
    <title>${title}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f1efe9;font-family:Arial,Helvetica,sans-serif;color:#171510;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${preheader}</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f1efe9;">
      <tr>
        <td align="center" style="padding:36px 16px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background-color:#ffffff;border:1px solid #e6e1d5;border-radius:20px;overflow:hidden;">
            <tr>
              <td align="center" style="padding:34px 28px 30px;background-color:#080808;">
                <a href="${SITE_URL}" style="display:inline-block;text-decoration:none;">
                  <img src="${SITE_URL}/logo.jpg" width="68" height="68" alt="TheVibe logo" style="display:block;width:68px;height:68px;border:2px solid #f6e8b1;border-radius:50%;object-fit:cover;">
                </a>
                <p style="margin:14px 0 0;color:#f6e8b1;font-size:13px;font-weight:bold;letter-spacing:4px;">THEVIBE</p>
                <p style="margin:12px 0 0;color:#aaa38d;font-size:11px;letter-spacing:2px;">${eyebrow}</p>
              </td>
            </tr>
            <tr>
              <td style="padding:38px 38px 42px;">
                <h1 style="margin:0 0 22px;color:#171510;font-family:Georgia,'Times New Roman',serif;font-size:30px;font-weight:400;line-height:1.2;">${title}</h1>
                <div style="color:#45423a;font-size:16px;line-height:1.7;">${content}</div>
                <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin-top:30px;">
                  <tr>
                    <td style="border-radius:999px;background-color:#f91d1d;">
                      <a href="${SITE_URL}" style="display:inline-block;padding:13px 22px;color:#ffffff;font-size:12px;font-weight:bold;letter-spacing:1px;text-decoration:none;">VISIT THEVIBE</a>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td align="center" style="padding:20px 28px;background-color:#f8f6f1;border-top:1px solid #eee9df;">
                <p style="margin:0;color:#777165;font-size:12px;line-height:1.6;">TheVibe · Connecting culture, creativity and community</p>
                <p style="margin:7px 0 0;color:#777165;font-size:12px;">Questions? <a href="mailto:hello@thevibe.red" style="color:#171510;text-decoration:underline;">hello@thevibe.red</a></p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}
