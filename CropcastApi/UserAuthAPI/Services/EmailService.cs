using MailKit.Net.Smtp;
using MimeKit;

namespace UserAuthAPI.Services;

public interface IEmailService
{
    Task SendPasswordResetEmailAsync(string toEmail, string resetToken);
}

public class EmailService : IEmailService
{
    private readonly IConfiguration _config;
    private readonly ILogger<EmailService> _logger;

    public EmailService(IConfiguration config, ILogger<EmailService> logger)
    {
        _config = config;
        _logger = logger;
    }

    public async Task SendPasswordResetEmailAsync(string toEmail, string resetToken)
    {
        var resetCode = resetToken;

        // ── DEV MODE: no SMTP configured → print to console ───────────────────
        var smtpHost     = _config["Email:Host"];
        var smtpUsername = _config["Email:Username"];
        var smtpPassword = _config["Email:Password"];

        bool smtpNotConfigured =
            string.IsNullOrWhiteSpace(smtpHost) ||
            string.IsNullOrWhiteSpace(smtpUsername) ||
            string.IsNullOrWhiteSpace(smtpPassword) ||
            smtpPassword == "your-app-password" ||
            smtpUsername == "your-email@gmail.com";

        if (smtpNotConfigured)
        {
            _logger.LogWarning("SMTP not configured. Printing reset code to console (DEV MODE).");
            Console.ForegroundColor = ConsoleColor.Yellow;
            Console.WriteLine("╔══════════════════════════════════════════════════╗");
            Console.WriteLine("║      PASSWORD RESET CODE  (DEV MODE)             ║");
            Console.WriteLine("╠══════════════════════════════════════════════════╣");
            Console.WriteLine($"║  To:    {toEmail}");
            Console.WriteLine($"║  Code:  {resetCode}");
            Console.WriteLine("╚══════════════════════════════════════════════════╝");
            Console.ResetColor();
            return;
        }

        // ── PRODUCTION: send real email via SMTP ──────────────────────────────
        var email = new MimeMessage();
        email.From.Add(MailboxAddress.Parse(_config["Email:From"]));
        email.To.Add(MailboxAddress.Parse(toEmail));
        email.Subject = "Your CropCast password reset code";

        var bodyBuilder = new BodyBuilder
        {
            HtmlBody = $@"
<!DOCTYPE html>
<html>
<body style='font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;'>
  <h2 style='color: #333;'>Password Reset Request</h2>
  <p>You requested a password reset for your account.</p>
  <p>Your 6-digit reset code is:</p>
  <p style='font-size:32px;font-weight:bold;letter-spacing:6px;'>{resetCode}</p>
  <p>This code expires in <strong>1 hour</strong>.</p>
  <p style='color:#888;font-size:12px;margin-top:24px;'>
    If you did not request this, please ignore this email. Your password will not change.
  </p>
</body>
</html>"
        };
        email.Body = bodyBuilder.ToMessageBody();

        using var smtp = new SmtpClient();
        await smtp.ConnectAsync(smtpHost, int.Parse(_config["Email:Port"] ?? "587"),
            MailKit.Security.SecureSocketOptions.StartTls);
        await smtp.AuthenticateAsync(smtpUsername, smtpPassword);
        await smtp.SendAsync(email);
        await smtp.DisconnectAsync(true);

        _logger.LogInformation("Password reset email sent to {Email}", toEmail);
    }
}
