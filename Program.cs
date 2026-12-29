using Microsoft.AspNetCore.StaticFiles;

var builder = WebApplication.CreateBuilder(args);
var app = builder.Build();

var contentTypes = new FileExtensionContentTypeProvider();
contentTypes.Mappings[".glb"] = "model/gltf-binary";
contentTypes.Mappings[".mp3"] = "audio/mpeg";
contentTypes.Mappings[".ogg"] = "audio/ogg";

var isDev = app.Environment.IsDevelopment();

app.UseDefaultFiles();
app.UseStaticFiles(new StaticFileOptions
{
    ContentTypeProvider = contentTypes,
    OnPrepareResponse = ctx =>
    {
        // 開發時停用快取，修改 JS 後重新整理即可看到結果
        ctx.Context.Response.Headers.CacheControl = isDev
            ? "no-cache, no-store, must-revalidate"
            : "public, max-age=3600";
    }
});

app.Run();
