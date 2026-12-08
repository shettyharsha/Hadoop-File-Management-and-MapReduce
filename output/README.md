# Output Directory

This folder stores downloaded files, verified results, and execution logs from HDFS operations and MapReduce jobs:

- `retrieved_sample.txt`: Verified local download from `/project_demo/input/sample.txt` via `hdfs dfs -get` (confirmed identical to `input/sample.txt`).
- `file_management_execution.log`: Complete terminal log capturing all 5 verified HDFS file management operations.
- `wordcount_result.txt`: Final MapReduce word count output retrieved from HDFS `/project_demo/mapreduce_output/part-r-00000`.
- `mapreduce_execution.log`: Full YARN MapReduce execution log showing mapper, combiner, reducer metrics, and counters.
