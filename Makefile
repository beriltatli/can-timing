PYTHON = .venv/bin/python

.PHONY: check reproduce
check:
	$(PYTHON) -m unittest discover -s tests -v

reproduce:
	$(PYTHON) -m canlog.road
	$(PYTHON) -m canlog.infer
	$(PYTHON) -m canlog.report
	$(PYTHON) -m analysis.paper
	$(PYTHON) -m tests.properties
