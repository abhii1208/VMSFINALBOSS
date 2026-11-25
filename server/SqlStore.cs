using System.Data;
using System.Text.Json.Nodes;
using Microsoft.Data.SqlClient;

namespace VisitorManagement.Api;

public sealed class SqlStore
{
    private readonly string _masterConnection;
    private readonly string _databaseConnection;

    public SqlStore(IConfiguration configuration)
    {
        var configured = configuration["VMS_SQL_CONNECTION_STRING"];
        var builder = string.IsNullOrWhiteSpace(configured)
            ? new SqlConnectionStringBuilder
            {
                DataSource = "127.0.0.1,14333", UserID = "sa",
                Password = configuration["MSSQL_SA_PASSWORD"] ?? LocalPassword(),
                TrustServerCertificate = true, Encrypt = true
            }
            : new SqlConnectionStringBuilder(configured);
        if (string.IsNullOrWhiteSpace(builder.Password) && !builder.IntegratedSecurity)
            throw new InvalidOperationException("Set MSSQL_SA_PASSWORD or VMS_SQL_CONNECTION_STRING.");
        builder.InitialCatalog = "master";
        _masterConnection = builder.ConnectionString;
        builder.InitialCatalog = "VisitorManagement";
        _databaseConnection = builder.ConnectionString;
    }

    private static string LocalPassword()
    {
        var current = new DirectoryInfo(Directory.GetCurrentDirectory());
        for (var depth = 0; current is not null && depth < 3; depth++, current = current.Parent)
        {
            var file = Path.Combine(current.FullName, ".env");
            if (!File.Exists(file)) continue;
            var line = File.ReadLines(file).FirstOrDefault(value => value.StartsWith("MSSQL_SA_PASSWORD=", StringComparison.Ordinal));
            if (line is not null) return line["MSSQL_SA_PASSWORD=".Length..].Trim().Trim('"', '\'');
        }
        return "";
    }

    public async Task InitializeAsync()
    {
        for (var attempt = 0; ; attempt++)
        {
            try { await InitializeOnceAsync(); return; }
            catch (SqlException) when (attempt < 29) { await Task.Delay(TimeSpan.FromSeconds(2)); }
        }
    }

    private async Task InitializeOnceAsync()
    {
        await using (var master = new SqlConnection(_masterConnection))
        {
            await master.OpenAsync();
            await using var create = new SqlCommand("IF DB_ID(N'VisitorManagement') IS NULL CREATE DATABASE VisitorManagement", master);
            await create.ExecuteNonQueryAsync();
        }
        await using var connection = new SqlConnection(_databaseConnection);
        await connection.OpenAsync();
        await using var command = new SqlCommand("""
            IF OBJECT_ID(N'dbo.Requests', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.Requests (
                    Id nvarchar(80) NOT NULL PRIMARY KEY,
                    RequestNumber nvarchar(40) NOT NULL UNIQUE,
                    RequesterId nvarchar(80) NOT NULL,
                    Status nvarchar(60) NOT NULL,
                    CreatedAt nvarchar(40) NOT NULL,
                    Payload nvarchar(max) NOT NULL,
                    CONSTRAINT CK_Requests_Payload_IsJson CHECK (ISJSON(Payload) = 1)
                );
                CREATE INDEX IX_Requests_Requester ON dbo.Requests(RequesterId, CreatedAt DESC);
                CREATE INDEX IX_Requests_Status ON dbo.Requests(Status, CreatedAt DESC);
            END;
            IF OBJECT_ID(N'dbo.RequestSequences', N'U') IS NULL
                CREATE TABLE dbo.RequestSequences (YearNumber int NOT NULL PRIMARY KEY, LastNumber int NOT NULL);
            """, connection);
        await command.ExecuteNonQueryAsync();
    }

    public async Task<List<JsonObject>> LoadAllAsync()
    {
        var requests = new List<JsonObject>();
        await using var connection = new SqlConnection(_databaseConnection);
        await connection.OpenAsync();
        await using var command = new SqlCommand("SELECT Payload FROM dbo.Requests ORDER BY CreatedAt DESC", connection);
        await using var reader = await command.ExecuteReaderAsync();
        while (await reader.ReadAsync()) requests.Add(JsonNode.Parse(reader.GetString(0))!.AsObject());
        return requests;
    }

    public async Task<JsonObject?> FindAsync(string id)
    {
        await using var connection = new SqlConnection(_databaseConnection);
        await connection.OpenAsync();
        await using var command = new SqlCommand("SELECT Payload FROM dbo.Requests WHERE Id = @id", connection);
        command.Parameters.Add(new SqlParameter("@id", SqlDbType.NVarChar, 80) { Value = id });
        var result = await command.ExecuteScalarAsync();
        return result is string text ? JsonNode.Parse(text)!.AsObject() : null;
    }

    public async Task SaveAsync(JsonObject request)
    {
        await using var connection = new SqlConnection(_databaseConnection);
        await connection.OpenAsync();
        await using var transaction = (SqlTransaction)await connection.BeginTransactionAsync();
        await using var command = new SqlCommand("""
            UPDATE dbo.Requests SET RequestNumber = @number, RequesterId = @requester,
                Status = @status, CreatedAt = @created, Payload = @payload WHERE Id = @id;
            IF @@ROWCOUNT = 0
                INSERT INTO dbo.Requests (Id, RequestNumber, RequesterId, Status, CreatedAt, Payload)
                VALUES (@id, @number, @requester, @status, @created, @payload);
            """, connection, transaction);
        command.Parameters.AddWithValue("@id", request.S("id"));
        command.Parameters.AddWithValue("@number", request.S("requestNumber"));
        command.Parameters.AddWithValue("@requester", request.S("requesterId"));
        command.Parameters.AddWithValue("@status", request.S("currentStatus"));
        command.Parameters.AddWithValue("@created", request.S("createdAt"));
        command.Parameters.Add(new SqlParameter("@payload", SqlDbType.NVarChar, -1) { Value = request.ToJsonString() });
        await command.ExecuteNonQueryAsync();
        await transaction.CommitAsync();
    }

    public async Task<int> NextSequenceAsync(int year)
    {
        await using var connection = new SqlConnection(_databaseConnection);
        await connection.OpenAsync();
        await using var transaction = (SqlTransaction)await connection.BeginTransactionAsync(IsolationLevel.Serializable);
        await using var command = new SqlCommand("""
            UPDATE dbo.RequestSequences WITH (UPDLOCK, HOLDLOCK)
                SET LastNumber = LastNumber + 1 WHERE YearNumber = @year;
            IF @@ROWCOUNT = 0 INSERT INTO dbo.RequestSequences (YearNumber, LastNumber) VALUES (@year, 1);
            SELECT LastNumber FROM dbo.RequestSequences WHERE YearNumber = @year;
            """, connection, transaction);
        command.Parameters.AddWithValue("@year", year);
        var number = Convert.ToInt32(await command.ExecuteScalarAsync());
        await transaction.CommitAsync();
        return number;
    }
}
