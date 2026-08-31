[Unit]
Description=Racing Map Tool Backend (Spring Boot)
After=network.target mysqld.service mariadb.service redis.service
Wants=mysqld.service mariadb.service redis.service

[Service]
Type=simple
User=racing
Group=racing
WorkingDirectory=__APP_DIR__/backend
EnvironmentFile=__APP_DIR__/deploy/racing.env
ExecStart=/usr/bin/java -Xms256m -Xmx1g -jar __APP_DIR__/backend/target/racing-map-tool-1.0.0.jar
Restart=on-failure
RestartSec=5
TimeoutStopSec=60
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
