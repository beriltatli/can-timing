PYTHON = python3.11

.PHONY: check reproduce
check:
	$(PYTHON) -m unittest discover -s tests -v

reproduce:
	$(PYTHON) -m canlog.road
