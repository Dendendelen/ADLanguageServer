#ifndef ADL_PARSER_WRAPPER_H
#define ADL_PARSER_WRAPPER_H

#include <napi.h>
#include <memory>
#include <vector>
#include <string>

#include "lexer.hpp"
#include "node.hpp"
#include "parser.hpp"
#include "exceptions.hpp"

class ParserWrapper : public Napi::ObjectWrap<ParserWrapper> {
public:
    static Napi::Object Init(Napi::Env env, Napi::Object exports);
    static Napi::Object NewInstance(Napi::Env env);
    
    ParserWrapper(const Napi::CallbackInfo& info);
    ~ParserWrapper();

private:
    static Napi::FunctionReference constructor;
    
    // Instance methods
    Napi::Value Parse(const Napi::CallbackInfo& info);
    Napi::Value ParseFile(const Napi::CallbackInfo& info);
    Napi::Value GetAST(const Napi::CallbackInfo& info);
    Napi::Value GetErrors(const Napi::CallbackInfo& info);
    Napi::Value GetSymbols(const Napi::CallbackInfo& info);
    Napi::Value GetFlatSymbols(const Napi::CallbackInfo& info);
    Napi::Value Reset(const Napi::CallbackInfo& info);
    
    // Static methods
    static Napi::Value AstTypeToString(const Napi::CallbackInfo& info);
    static Napi::Value GetAstTypes(const Napi::CallbackInfo& info);
    
    // Internal helpers
    Napi::Object NodeToJS(Napi::Env env, PNode node, int depth = 0);
    Napi::Object SymbolFromNode(Napi::Env env, PNode node);
    static int AstTypeToLspSymbolKind(AST_type type);
    static std::string AstTypeToKindString(AST_type type);
    static bool IsSymbolNode(AST_type type);
    void CollectSymbols(PNode node, std::vector<Napi::Object>& symbols, Napi::Env env);
    void CollectFlatSymbolNames(PNode node, std::vector<std::string>& names);
    void ClearState();
    
    // State - Parser owns the Lexer internally
    std::unique_ptr<Lexer> lexer_;     // Only used temporarily before Parser takes ownership
    std::unique_ptr<Parser> parser_;   // Parser manages its own Tree internally
    std::vector<std::string> errors_;
    bool parsed_ = false;
};

#endif // ADL_PARSER_WRAPPER_H