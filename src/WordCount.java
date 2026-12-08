import java.io.IOException;
import java.util.StringTokenizer;

import org.apache.hadoop.conf.Configuration;
import org.apache.hadoop.fs.Path;
import org.apache.hadoop.io.IntWritable;
import org.apache.hadoop.io.Text;
import org.apache.hadoop.mapreduce.Job;
import org.apache.hadoop.mapreduce.Mapper;
import org.apache.hadoop.mapreduce.Reducer;
import org.apache.hadoop.mapreduce.lib.input.FileInputFormat;
import org.apache.hadoop.mapreduce.lib.output.FileOutputFormat;

/**
 * ============================================================================
 * College Project: Hadoop File Management and MapReduce Implementation
 * File: WordCount.java
 * ============================================================================
 *
 * Description:
 * This is a standard MapReduce program written in Java to calculate the
 * frequency of each word in a given text file stored on HDFS.
 *
 * Core Components of MapReduce:
 * 1. Mapper (TokenizerMapper):
 *    - Reads input text line by line.
 *    - Splits lines into individual words using StringTokenizer.
 *    - Emits a key-value pair for each word: <word, 1>.
 *
 * 2. Shuffle & Sort (Handled automatically by Hadoop Framework):
 *    - Collects all intermediate pairs with the same key.
 *    - Groups them into: <word, [1, 1, 1, ...]> before passing to the Reducer.
 *
 * 3. Reducer (IntSumReducer):
 *    - Receives a word and an iterable list of counts (1s).
 *    - Aggregates the counts to compute the total frequency.
 *    - Emits the final key-value pair: <word, total_count>.
 *
 * 4. Driver (main method):
 *    - Configures and submits the MapReduce Job to the Hadoop cluster.
 */
public class WordCount {

    /**
     * ------------------------------------------------------------------------
     * Mapper Class: TokenizerMapper
     * ------------------------------------------------------------------------
     * Generic parameters:
     * - Object (Input Key): Offset of the line from the beginning of the file.
     * - Text (Input Value): The actual line of text.
     * - Text (Output Key): The individual word emitted by the mapper.
     * - IntWritable (Output Value): The count (always 1 for each occurrence).
     */
    public static class TokenizerMapper
            extends Mapper<Object, Text, Text, IntWritable> {

        // IntWritable instance with value 1 (reused to minimize memory allocation)
        private final static IntWritable one = new IntWritable(1);
        // Text instance to store the current word
        private Text word = new Text();

        @Override
        public void map(Object key, Text value, Context context)
                throws IOException, InterruptedException {

            // Convert the Hadoop Text value to a standard Java String
            String line = value.toString();

            // Tokenize the line into individual words separated by whitespace
            StringTokenizer itr = new StringTokenizer(line);

            // Iterate over each token and write <word, 1> to the context
            while (itr.hasMoreTokens()) {
                word.set(itr.nextToken());
                context.write(word, one);
            }
        }
    }

    /**
     * ------------------------------------------------------------------------
     * Reducer Class: IntSumReducer
     * ------------------------------------------------------------------------
     * Generic parameters:
     * - Text (Input Key): The word being aggregated.
     * - IntWritable (Input Values): An Iterable containing all counts (1s) for this word.
     * - Text (Output Key): The word.
     * - IntWritable (Output Value): The total aggregated count of this word.
     */
    public static class IntSumReducer
            extends Reducer<Text, IntWritable, Text, IntWritable> {

        // IntWritable instance to hold the calculated sum
        private IntWritable result = new IntWritable();

        @Override
        public void reduce(Text key, Iterable<IntWritable> values, Context context)
                throws IOException, InterruptedException {

            int sum = 0;

            // Sum up all count values associated with this word
            for (IntWritable val : values) {
                sum += val.get();
            }

            // Set the aggregated sum and write <word, total_count> to output
            result.set(sum);
            context.write(key, result);
        }
    }

    /**
     * ------------------------------------------------------------------------
     * Driver Method: main
     * ------------------------------------------------------------------------
     * Configures the MapReduce job, specifies input/output formats, mapper,
     * combiner, and reducer classes, and submits the job for execution.
     *
     * Expected Arguments:
     * args[0] = HDFS path to input file/directory (e.g. /project_demo/mapreduce_input)
     * args[1] = HDFS path to output directory (e.g. /project_demo/mapreduce_output)
     */
    public static void main(String[] args) throws Exception {

        // Check if both input and output paths are provided
        if (args.length != 2) {
            System.err.println("=====================================================");
            System.err.println("Error: Incorrect number of arguments.");
            System.err.println("Usage: hadoop jar WordCount.jar WordCount <hdfs_input_path> <hdfs_output_path>");
            System.err.println("Example: hadoop jar WordCount.jar WordCount /project_demo/mapreduce_input /project_demo/mapreduce_output");
            System.err.println("=====================================================");
            System.exit(-1);
        }

        // Create a new Hadoop configuration object
        Configuration conf = new Configuration();

        // Create a Job instance with a descriptive name
        Job job = Job.getInstance(conf, "College Project - Word Count");

        // Specify the jar file by identifying the main class
        job.setJarByClass(WordCount.class);

        // Assign Mapper, Combiner, and Reducer classes
        job.setMapperClass(TokenizerMapper.class);
        job.setCombinerClass(IntSumReducer.class); // Local aggregation on mapper nodes
        job.setReducerClass(IntSumReducer.class);

        // Define the output key and value types for the MapReduce job
        job.setOutputKeyClass(Text.class);
        job.setOutputValueClass(IntWritable.class);

        // Set the input path (reads from HDFS)
        FileInputFormat.addInputPath(job, new Path(args[0]));

        // Set the output path (writes to HDFS; MUST NOT exist prior to job run)
        FileOutputFormat.setOutputPath(job, new Path(args[1]));

        // Submit the job and wait for completion
        // Passing 'true' prints verbose execution progress and counters to the console
        boolean success = job.waitForCompletion(true);

        // Exit with status 0 on success, or 1 on failure
        System.exit(success ? 0 : 1);
    }
}
