using System.Text.Json.Nodes;
using VisitorManagement.Api;

var builder=WebApplication.CreateBuilder(args);
builder.WebHost.UseUrls(builder.Configuration["VMS_URL"] ?? "http://127.0.0.1:8000");
builder.Services.AddSingleton<SqlStore>();
builder.Services.AddSingleton<VmsService>();
var app=builder.Build();
var requestLock=new SemaphoreSlim(1,1);
app.Use(async (context,next)=>
{
    context.Response.Headers.CacheControl="no-store";
    context.Response.Headers.XContentTypeOptions="nosniff";
    context.Response.Headers.XFrameOptions="DENY";
    context.Response.Headers["Referrer-Policy"]="no-referrer";
    context.Response.Headers["Permissions-Policy"]="camera=(), microphone=(), geolocation=()";
    context.Response.Headers["Content-Security-Policy"]="default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'";
    await requestLock.WaitAsync();
    try { await next(); }
    catch(ApiException ex)
    {
        context.Response.StatusCode=ex.Status;
        await context.Response.WriteAsJsonAsync(new {error=ex.Message});
    }
    catch(Exception ex)
    {
        app.Logger.LogError(ex,"Unhandled request error");
        context.Response.StatusCode=500;
        await context.Response.WriteAsJsonAsync(new {error="The application encountered an unexpected server error."});
    }
    finally { requestLock.Release(); }
});
app.UseDefaultFiles();app.UseStaticFiles();

static JsonObject Actor(HttpContext context,params string[] roles)
    => VmsService.RequireUser(VmsService.User(context.Request.Headers["X-Visitor-Role"].ToString()),roles);
static async Task<JsonObject> Body(HttpContext context)
{
    if(context.Request.ContentLength is null or <=0 or >2_000_000)throw new ApiException(400,"A valid JSON request body is required.");
    try
    {
        var node=await JsonNode.ParseAsync(context.Request.Body);
        return node as JsonObject??throw new ApiException(400,"The JSON request body must be an object.");
    }
    catch(System.Text.Json.JsonException){throw new ApiException(400,"A valid JSON request body is required.");}
}
app.MapGet("/api/health",()=>Results.Json(new {status="Healthy",service="RR Visitor Management System",database="Microsoft SQL Server"}));
app.MapGet("/api/users",()=>Results.Json(VmsService.Users));
app.MapGet("/api/visitor-requests",async (HttpContext context,SqlStore store)=>
{
    var actor=Actor(context);var requests=await store.LoadAllAsync();
    if(actor.S("role")=="HOST_REQUESTER")requests=requests.Where(r=>r.S("requesterId")==actor.S("id")).ToList();
    var items=requests.Select(VmsService.ListItem).ToArray();
    return Results.Json(new {items,total=items.Length});
});
app.MapGet("/api/visitor-requests/{id}",async (string id,HttpContext context,SqlStore store)=>
{
    var actor=Actor(context);var request=await store.FindAsync(id)??throw new ApiException(404,"Visitor request was not found.");
    if(actor.S("role")=="HOST_REQUESTER"&&request.S("requesterId")!=actor.S("id"))throw new ApiException(403,"Only the requester can view this request.");
    return Results.Json(VmsService.Detail(request,actor.S("role")=="EXPORT_CONTROL",actor.S("role")=="RECEPTION"));
});
app.MapGet("/api/visitor-forms/{id}",async (string id,HttpContext context,VmsService service)
    =>Results.Json(await service.EditableFormAsync(id,Actor(context,"HOST_REQUESTER"))));
app.MapGet("/api/visitor-forms/{id}/screening-results",async (string id,HttpContext context,VmsService service)
    =>Results.File(await service.ScreeningBytesAsync(id,Actor(context,"HOST_REQUESTER","EXPORT_CONTROL")),"application/pdf","Denied Party Screening Results.pdf"));
app.MapGet("/api/dashboard",async (HttpContext context,VmsService service)=>Results.Json(await service.DashboardAsync(Actor(context))));
app.MapGet("/api/ec/dashboard",async (HttpContext context,VmsService service)=>{Actor(context,"EXPORT_CONTROL");return Results.Json(await service.EcDashboardAsync());});
app.MapGet("/api/reception/dashboard",async (HttpContext context,VmsService service)=>{Actor(context,"RECEPTION");return Results.Json(await service.ReceptionDashboardAsync());});
app.MapGet("/api/analytics",async (HttpContext context,VmsService service)=>Results.Json(await service.AnalyticsAsync(Actor(context))));
app.MapGet("/api/analytics/export.csv",async (HttpContext context,VmsService service)
    =>Results.File(await service.CsvAsync(context.Request.Query,Actor(context)),"text/csv; charset=utf-8","visitor-analytics.csv"));
app.MapGet("/api/analytics/export.xlsx",async (HttpContext context,VmsService service)
    =>Results.File(await service.XlsxAsync(context.Request.Query,Actor(context)),"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","visitor-analytics.xlsx"));
app.MapPost("/api/visitor-requests",async (HttpContext context,VmsService service)
    =>Results.Json(await service.CreateAsync(await Body(context),Actor(context,"HOST_REQUESTER")),statusCode:201));
app.MapPost("/api/visitor-forms/{id}/submit",async (string id,HttpContext context,VmsService service)
    =>Results.Json(await service.SubmitFormAsync(id,await Body(context),Actor(context,"HOST_REQUESTER"))));
app.MapPost("/api/visitor-forms/{id}/screening-results",async (string id,HttpContext context,VmsService service)=>
{
    var actor=Actor(context,"HOST_REQUESTER");
    if(!context.Request.ContentType?.Split(';')[0].Trim().Equals("application/pdf",StringComparison.OrdinalIgnoreCase)??true)
        throw new ApiException(400,"Denied Party Screening Results must be uploaded as a PDF.");
    if(context.Request.ContentLength is null or <=0 or >10485760)throw new ApiException(400,"The PDF must be between 1 byte and 10 MB.");
    using var memory=new MemoryStream();await context.Request.Body.CopyToAsync(memory);
    return Results.Json(await service.UploadScreeningAsync(id,memory.ToArray(),actor),statusCode:201);
});
app.MapPost("/api/visitor-requests/{id}/actions",async (string id,HttpContext context,VmsService service)
    =>Results.Json(await service.ActionAsync(id,await Body(context),Actor(context))));
app.MapFallback(async context=>
{
    if(context.Request.Path.StartsWithSegments("/api")){context.Response.StatusCode=404;await context.Response.WriteAsJsonAsync(new{error="API route was not found."});return;}
    var file=Path.Combine(app.Environment.WebRootPath??"", "index.html");
    if(File.Exists(file)){context.Response.ContentType="text/html; charset=utf-8";await context.Response.SendFileAsync(file);}
    else context.Response.StatusCode=404;
});
await app.Services.GetRequiredService<SqlStore>().InitializeAsync();
await app.RunAsync();
