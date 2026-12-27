using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using UserAuthAPI.Data;
using UserAuthAPI.Helpers;
using UserAuthAPI.Middleware;
using UserAuthAPI.Services;

var builder = WebApplication.CreateBuilder(args);

// ── Database ──────────────────────────────────────────────────────────────────
// Production (Render + TiDB Cloud MySQL-compatible): set DATABASE_URL to the
// mysql:// connection URI, or ConnectionStrings:DefaultConnection to a MySQL
// connection string (Server=...;Port=4000;Database=...;User=...;Password=...;SslMode=Required).
// Local development can keep using SQL Server via ConnectionStrings:DefaultConnection.
var databaseUrl = builder.Configuration["DATABASE_URL"];
var connectionString = !string.IsNullOrWhiteSpace(databaseUrl)
    ? ConvertMySqlUrl(databaseUrl)
    : builder.Configuration.GetConnectionString("DefaultConnection");
var useMySql = !string.IsNullOrWhiteSpace(databaseUrl)
    || (connectionString?.Contains("Server=", StringComparison.OrdinalIgnoreCase) ?? false)
       && !(connectionString?.Contains("Trusted_Connection", StringComparison.OrdinalIgnoreCase) ?? false)
       && !(connectionString?.Contains("Initial Catalog", StringComparison.OrdinalIgnoreCase) ?? false);

builder.Services.AddDbContext<AppDbContext>(options =>
{
    if (useMySql)
        options.UseMySql(connectionString, new MySqlServerVersion(new Version(8, 0, 36)));
    else
        options.UseSqlServer(connectionString);
});

static string ConvertMySqlUrl(string url)
{
    if (!url.StartsWith("mysql://", StringComparison.OrdinalIgnoreCase))
        return url;
    var uri = new Uri(url);
    var userInfo = uri.UserInfo.Split(':', 2);
    var username = Uri.UnescapeDataString(userInfo[0]);
    var password = userInfo.Length > 1 ? Uri.UnescapeDataString(userInfo[1]) : string.Empty;
    var database = uri.AbsolutePath.TrimStart('/');
    var port = uri.Port > 0 ? uri.Port : 3306;
    return $"Server={uri.Host};Port={port};Database={database};User={username};Password={password};SslMode=Required";
}

// ── Application Services ──────────────────────────────────────────────────────
builder.Services.AddScoped<IAuthService,  AuthService>();
builder.Services.AddScoped<IEmailService, EmailService>();
builder.Services.AddScoped<JwtHelper>();

// ── JWT Authentication ────────────────────────────────────────────────────────
var jwtKey = builder.Configuration["Jwt:Key"]
    ?? throw new InvalidOperationException("JWT Key is not configured in appsettings.json");

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer           = true,
            ValidateAudience         = true,
            ValidateLifetime         = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer              = builder.Configuration["Jwt:Issuer"],
            ValidAudience            = builder.Configuration["Jwt:Audience"],
            IssuerSigningKey         = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
            ClockSkew                = TimeSpan.Zero   // tokens expire exactly on time
        };

        // Return clean JSON on 401 instead of empty body
        options.Events = new JwtBearerEvents
        {
            OnChallenge = async context =>
            {
                context.HandleResponse();
                context.Response.StatusCode  = 401;
                context.Response.ContentType = "application/json";
                await context.Response.WriteAsJsonAsync(new
                {
                    message = "Unauthorized. Please login and provide a valid Bearer token."
                });
            }
        };
    });

builder.Services.AddAuthorization();

// ── Controllers (with custom validation error format) ─────────────────────────
builder.Services.AddControllers()
    .ConfigureApiBehaviorOptions(options =>
    {
        options.InvalidModelStateResponseFactory = context =>
        {
            var errors = context.ModelState
                .Where(e => e.Value?.Errors.Count > 0)
                .ToDictionary(
                    k => k.Key,
                    v => v.Value!.Errors.Select(e => e.ErrorMessage).ToArray()
                );

            return new Microsoft.AspNetCore.Mvc.BadRequestObjectResult(new
            {
                message = "Validation failed.",
                errors
            });
        };
    });

// ── Swagger ───────────────────────────────────────────────────────────────────
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo
    {
        Title       = "User Auth API",
        Version     = "v1",
        Description = "Authentication API — Register, Login, Forgot/Reset Password, Profile"
    });

    // Enable JWT in Swagger UI
    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Description = "Paste your JWT token here.\nExample: Bearer eyJhbGci...",
        Name        = "Authorization",
        In          = ParameterLocation.Header,
        Type        = SecuritySchemeType.Http,
        Scheme      = "bearer",
        BearerFormat = "JWT"
    });

    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference
                {
                    Type = ReferenceType.SecurityScheme,
                    Id   = "Bearer"
                }
            },
            Array.Empty<string>()
        }
    });
});

// ── CORS ──────────────────────────────────────────────────────────────────────
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAll", policy =>
        policy.AllowAnyOrigin().AllowAnyMethod().AllowAnyHeader());
});

// ─────────────────────────────────────────────────────────────────────────────
var app = builder.Build();

// ── Middleware Pipeline ───────────────────────────────────────────────────────
app.UseSwagger();
app.UseSwaggerUI(c =>
{
    c.SwaggerEndpoint("/swagger/v1/swagger.json", "User Auth API v1");
    c.DisplayRequestDuration();
});

app.UseMiddleware<GlobalExceptionMiddleware>();   // catches all unhandled exceptions
app.UseCors("AllowAll");
// app.UseHttpsRedirection();                     // enable only with HTTPS certificate
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.MapGet("/health", () => Results.Ok(new { status = "ok" }));

// ── Auto-migrate on startup ───────────────────────────────────────────────────
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    if (useMySql)
        db.Database.EnsureCreated();
    else
        db.Database.Migrate();
}

var port = Environment.GetEnvironmentVariable("PORT");
if (!string.IsNullOrWhiteSpace(port))
    app.Urls.Add($"http://0.0.0.0:{port}");
app.Run();
