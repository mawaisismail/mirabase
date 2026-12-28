"""Mirabase for Haystack: a retriever that returns cited passages as documents.

from haystack import Pipeline
from mirabase_haystack import MirabaseRetriever

pipeline = Pipeline()
pipeline.add_component("retriever", MirabaseRetriever())
documents = pipeline.run({"retriever": {"query": "When do we ship?"}})["retriever"]["documents"]
print([(document.meta["path"], document.meta["version_id"]) for document in documents])
"""

from ._retriever import MirabaseRetriever

__version__ = "0.12.0"

__all__ = ["MirabaseRetriever", "__version__"]
