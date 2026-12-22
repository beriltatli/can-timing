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
	MPLCONFIGDIR=$(CURDIR)/data/mpl XDG_CACHE_HOME=$(CURDIR)/data/cache $(PYTHON) -m search.optimism
	$(PYTHON) -m search.road
	$(PYTHON) -m search.report
	$(PYTHON) -m analysis.priority
	$(PYTHON) -m search.readme
