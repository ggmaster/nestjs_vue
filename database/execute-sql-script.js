require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

// 从环境变量获取Supabase配置
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;

console.log('=== 执行SQL脚本到Supabase ===');
console.log('Supabase URL:', supabaseUrl);

// 验证配置是否存在
if (!supabaseUrl || !supabaseKey) {
  console.error('❌ 错误: 缺少Supabase配置');
  process.exit(1);
}

// 创建Supabase客户端
const supabase = createClient(supabaseUrl, supabaseKey);

// 读取SQL文件
function readSqlFile(filePath) {
  try {
    const sqlContent = fs.readFileSync(filePath, 'utf8');
    console.log(`✓ 成功读取SQL文件，共 ${sqlContent.length} 字符`);
    return sqlContent;
  } catch (error) {
    console.error('❌ 读取SQL文件失败:', error.message);
    process.exit(1);
  }
}

// 分割SQL语句
function splitSqlStatements(sqlContent) {
  // 按分号分割SQL语句，但要注意字符串和注释中的分号
  const statements = [];
  let inString = null;
  let inComment = false;
  let statement = '';
  
  for (let i = 0; i < sqlContent.length; i++) {
    const char = sqlContent[i];
    const nextChar = sqlContent[i + 1] || '';
    
    // 处理多行注释
    if (char === '/' && nextChar === '*') {
      inComment = true;
      i++; // 跳过 *
      continue;
    }
    
    if (inComment) {
      if (char === '*' && nextChar === '/') {
        inComment = false;
        i++; // 跳过 /
      }
      continue;
    }
    
    // 处理单行注释
    if (char === '-' && nextChar === '-') {
      while (i < sqlContent.length && sqlContent[i] !== '\n') {
        i++;
      }
      continue;
    }
    
    // 处理字符串
    if ((char === "'" || char === '"') && (i === 0 || sqlContent[i - 1] !== '\\')) {
      if (inString === char) {
        inString = null;
      } else if (inString === null) {
        inString = char;
      }
    }
    
    statement += char;
    
    // 当遇到分号且不在字符串内时，分割语句
    if (char === ';' && !inString && !inComment) {
      statements.push(statement.trim());
      statement = '';
    }
  }
  
  // 添加最后一个语句（如果有）
  if (statement.trim()) {
    statements.push(statement.trim());
  }
  
  console.log(`✓ 成功分割SQL文件，共 ${statements.length} 条语句`);
  return statements;
}

// 执行单个SQL语句
async function executeSqlStatement(sql) {
  try {
    // 使用rpc执行SQL（如果可用）
    const result = await supabase.rpc('pg_catalog.pg_execute', {
      query: sql
    });
    
    if (result.error) {
      console.error('❌ SQL执行失败:', result.error.message);
      console.log('  SQL:', sql);
      return false;
    }
    
    console.log('✓ SQL执行成功');
    return true;
  } catch (error) {
    console.error('❌ SQL执行异常:', error.message);
    console.log('  SQL:', sql);
    return false;
  }
}

// 执行所有SQL语句
async function executeAllStatements(statements) {
  let successCount = 0;
  let failCount = 0;
  
  for (let i = 0; i < statements.length; i++) {
    const sql = statements[i];
    console.log(`\n执行语句 ${i + 1}/${statements.length}:`);
    
    // 简化显示的SQL
    const displaySql = sql.length > 100 ? sql.substring(0, 100) + '...' : sql;
    console.log(`  SQL: ${displaySql}`);
    
    const success = await executeSqlStatement(sql);
    if (success) {
      successCount++;
    } else {
      failCount++;
      console.log('⚠️  继续执行下一条语句...');
    }
  }
  
  return { successCount, failCount };
}

// 主函数
async function main() {
  try {
    const sqlFilePath = path.join(__dirname, 'init.sql');
    console.log(`开始执行SQL文件: ${sqlFilePath}`);
    
    // 读取SQL文件
    const sqlContent = readSqlFile(sqlFilePath);
    
    // 分割SQL语句
    const statements = splitSqlStatements(sqlContent);
    
    // 执行所有SQL语句
    const startTime = Date.now();
    const { successCount, failCount } = await executeAllStatements(statements);
    const duration = Date.now() - startTime;
    
    console.log('\n=== 执行结果汇总 ===');
    console.log(`总语句数: ${successCount + failCount}`);
    console.log(`成功: ${successCount}`);
    console.log(`失败: ${failCount}`);
    console.log(`总耗时: ${duration}ms`);
    
    if (failCount > 0) {
      console.log('\n⚠️  部分语句执行失败，请检查错误信息');
    } else {
      console.log('\n🎉 所有SQL语句执行成功！');
    }
    
  } catch (error) {
    console.error('❌ 执行过程中发生严重错误:', error.message);
  }
}

// 运行主函数
main();
