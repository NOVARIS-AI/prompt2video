#!/bin/sh
set -eu
# Render supplies PORT at runtime; the legacy app originally hard-coded 8080.
sed -i 's/const PORT=8080;/const PORT=Number(process.env.PORT)||8080;/' /app/server.js
# Resolve the bridge script relative to the deployed app, not the old /workspace path.
sed -i "s|fs.readFileSync('/workspace/local-bridge.js')|fs.readFileSync(__dirname+'/local-bridge.js')|" /app/server.js
exec npm start
