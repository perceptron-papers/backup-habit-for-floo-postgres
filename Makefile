verify:
	npm install --no-audit --no-fund
	python3 -m venv .venv
	.venv/bin/pip install -q -r requirements.txt
	.venv/bin/python verify.py
