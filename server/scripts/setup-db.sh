#!/bin/bash

# Test if we can reach port 5432 (direct connection)
if timeout 3 bash -c "</dev/tcp/db.ifuffucseweexnzykdog.supabase.co/5432" 2>/dev/null; then
    echo "✅ Direct connection available (port 5432)"
    export DATABASE_URL="postgresql://postgres:b85Li4vM3psKi9i1@db.ifuffucseweexnzykdog.supabase.co:5432/postgres?sslmode=require"
else
    echo "⚠️  Direct connection blocked, using pooled connection (port 6543)"
    export DATABASE_URL="postgresql://postgres:b85Li4vM3psKi9i1@db.ifuffucseweexnzykdog.supabase.co:6543/postgres?pgbouncer=true&connection_limit=1"
fi

# Run the command passed as arguments
exec "$@"