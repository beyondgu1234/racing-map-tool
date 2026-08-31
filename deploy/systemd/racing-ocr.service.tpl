[Unit]
Description=Racing Map Tool OCR Service (PaddleOCR)
After=network.target

[Service]
Type=simple
User=racing
Group=racing
WorkingDirectory=__APP_DIR__/ocr-service
ExecStart=__APP_DIR__/ocr-service/.venv/bin/python __APP_DIR__/ocr-service/ocr_server.py --host 127.0.0.1 --port 5001
Restart=on-failure
RestartSec=5
Environment=OPENBLAS_NUM_THREADS=2
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
